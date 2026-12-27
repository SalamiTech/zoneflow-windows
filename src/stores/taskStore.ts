import { create } from "zustand";
import { format } from "date-fns";
import type { Task, Idea, Workspace } from "../types";
import { isTrayWindow } from "../services/supabase";
import { markChanged, markDeleted, migrateIds, type Pending } from "../services/syncMerge";
import { useAuthStore } from "./authStore";
import { useTimerStore } from "./timerStore";

/** Unpushed local changes per table, consumed by services/sync.ts. */
export interface TaskPending {
  tasks: Pending<Task>;
  workspaces: Pending<Workspace>;
  ideas: Pending<Idea>;
}

interface LocalData {
  tasks: Task[];
  workspaces: Workspace[];
  ideas: Idea[];
  pending: TaskPending;
}

interface TaskStoreState extends LocalData {
  selectedWorkspaceId: string | null;

  // Tasks
  addTask: (text: string, workspaceId?: string | null) => Promise<void>;
  toggleTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  updateTask: (id: string, text: string) => Promise<void>;
  reorderTasks: (orderedTaskIds: string[]) => Promise<void>;

  // Ideas
  addIdea: (text: string) => Promise<void>;
  deleteIdea: (id: string) => Promise<void>;
  convertIdeaToTask: (id: string) => Promise<void>;

  // Workspaces
  addWorkspace: (name: string, colorHex: string) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;
  setSelectedWorkspace: (id: string | null) => void;

  /** Re-read persisted data (the tray window, which never writes). */
  reloadFromStorage: () => void;

  // Computed
  filteredTasks: () => Task[];
  completedTasksToday: () => number;
}

const DATA_KEY = "zoneflow-local-data"; // tasks, workspaces, pending
const IDEAS_KEY = "zoneflow-ideas";

const now = () => new Date().toISOString();
const userId = () => useAuthStore.getState().user?.id ?? "";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadLocalData(): LocalData {
  const saved = readJson<Partial<Omit<LocalData, "ideas">>>(DATA_KEY, {});
  const pending: TaskPending = { tasks: {}, workspaces: {}, ideas: {}, ...saved.pending };
  // Legacy ideas had converted_to_task and no mode/workspace; converted ones were hidden.
  const legacyIdeas = readJson<(Idea & { converted_to_task?: boolean })[]>(IDEAS_KEY, [])
    .filter((i) => !i.converted_to_task)
    .map(({ converted_to_task: _, ...i }) => ({ ...i, mode: i.mode ?? "focus", workspace_id: i.workspace_id ?? null }));

  // One-time migration: non-UUID ids get a UUID (references remapped) and are marked dirty.
  const ws = migrateIds(saved.workspaces ?? []);
  const remapWs = (id: string | null) => (id ? ws.remap[id] ?? id : null);
  const tasks = migrateIds((saved.tasks ?? []).map((t) => ({ ...t, workspace_id: remapWs(t.workspace_id) })));
  const ideas = migrateIds(legacyIdeas.map((i) => ({ ...i, workspace_id: remapWs(i.workspace_id) })));
  const at = now();
  return {
    workspaces: ws.rows,
    tasks: tasks.rows,
    ideas: ideas.rows,
    pending: {
      workspaces: markChanged(pending.workspaces, Object.values(ws.remap), at),
      tasks: markChanged(pending.tasks, Object.values(tasks.remap), at),
      ideas: markChanged(pending.ideas, Object.values(ideas.remap), at),
    },
  };
}

export const useTaskStore = create<TaskStoreState>((set, get) => {
  /** Sets one table's rows together with its updated pending map. */
  const commit = <K extends keyof TaskPending>(
    table: K,
    rows: TaskStoreState[K],
    pending: TaskPending[K]
  ) => set({ [table]: rows, pending: { ...get().pending, [table]: pending } } as Partial<TaskStoreState>);

  const changeTasks = (tasks: Task[], ids: string[]) =>
    commit("tasks", tasks, markChanged(get().pending.tasks, ids, now()));

  return {
    ...loadLocalData(),
    selectedWorkspaceId: null,

    addTask: async (text, workspaceId) => {
      const { tasks } = get();
      const at = now();
      const task: Task = {
        id: crypto.randomUUID(),
        user_id: userId(),
        text,
        workspace_id: workspaceId ?? get().selectedWorkspaceId,
        is_done: false,
        completed_at: null,
        sort_order: tasks.length,
        created_at: at,
        updated_at: at,
      };
      changeTasks([...tasks, task], [task.id]);
    },

    toggleTask: async (id) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      const updates = { is_done: !task.is_done, completed_at: task.is_done ? null : now() };
      changeTasks(get().tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)), [id]);
    },

    deleteTask: async (id) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      commit("tasks", get().tasks.filter((t) => t.id !== id), markDeleted(get().pending.tasks, task, now()));
    },

    updateTask: async (id, text) => {
      changeTasks(get().tasks.map((t) => (t.id === id ? { ...t, text } : t)), [id]);
    },

    reorderTasks: async (orderedTaskIds) => {
      const tasksById = new Map(get().tasks.map((task) => [task.id, task]));
      const normalized = orderedTaskIds
        .map((id, index) => {
          const task = tasksById.get(id);
          if (!task) return null;
          return { ...task, sort_order: index };
        })
        .filter((task): task is Task => task !== null);

      if (normalized.length === 0) return;

      const included = new Set(normalized.map((task) => task.id));
      const remaining = get().tasks
        .filter((task) => !included.has(task.id))
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((task, index) => ({ ...task, sort_order: normalized.length + index }));

      const merged = [...normalized, ...remaining].sort((a, b) => a.sort_order - b.sort_order);
      const moved = merged.filter((t) => tasksById.get(t.id)?.sort_order !== t.sort_order).map((t) => t.id);
      changeTasks(merged, moved);
    },

    addIdea: async (text) => {
      const mode = useTimerStore.getState().mode;
      const idea: Idea = {
        id: crypto.randomUUID(),
        user_id: userId(),
        text,
        mode: mode === "longBreak" ? "long_break" : mode,
        workspace_id: get().selectedWorkspaceId,
        created_at: now(),
      };
      commit("ideas", [idea, ...get().ideas], markChanged(get().pending.ideas, [idea.id], now()));
    },

    deleteIdea: async (id) => {
      const idea = get().ideas.find((i) => i.id === id);
      if (!idea) return;
      commit("ideas", get().ideas.filter((i) => i.id !== id), markDeleted(get().pending.ideas, idea, now()));
    },

    convertIdeaToTask: async (id) => {
      const idea = get().ideas.find((i) => i.id === id);
      if (!idea) return;
      await get().addTask(idea.text, idea.workspace_id);
      await get().deleteIdea(id);
    },

    addWorkspace: async (name, colorHex) => {
      const { workspaces } = get();
      const at = now();
      const workspace: Workspace = {
        id: crypto.randomUUID(),
        user_id: userId(),
        name,
        color_hex: colorHex,
        icon: null,
        sort_order: workspaces.length,
        created_at: at,
        updated_at: at,
      };
      commit("workspaces", [...workspaces, workspace], markChanged(get().pending.workspaces, [workspace.id], at));
    },

    deleteWorkspace: async (id) => {
      const workspace = get().workspaces.find((w) => w.id === id);
      if (!workspace) return;
      // Mirrors the FK's `on delete set null`, which a soft delete doesn't trigger.
      const orphaned = get().tasks.filter((t) => t.workspace_id === id).map((t) => t.id);
      changeTasks(
        get().tasks.map((t) => (t.workspace_id === id ? { ...t, workspace_id: null } : t)),
        orphaned
      );
      commit(
        "workspaces",
        get().workspaces.filter((w) => w.id !== id),
        markDeleted(get().pending.workspaces, workspace, now())
      );
      if (get().selectedWorkspaceId === id) set({ selectedWorkspaceId: null });
    },

    setSelectedWorkspace: (id) => set({ selectedWorkspaceId: id }),

    reloadFromStorage: () => set(loadLocalData()),

    filteredTasks: () => {
      const { tasks, selectedWorkspaceId } = get();
      if (!selectedWorkspaceId) return tasks;
      return tasks.filter((t) => t.workspace_id === selectedWorkspaceId);
    },

    completedTasksToday: () => {
      const today = format(new Date(), "yyyy-MM-dd");
      return get().tasks.filter(
        (t) => t.is_done && t.completed_at && format(new Date(t.completed_at), "yyyy-MM-dd") === today
      ).length;
    },
  };
});

// Only the main window persists; the tray window just reads.
useTaskStore.subscribe((s, prev) => {
  if (isTrayWindow) return;
  if (s.tasks !== prev.tasks || s.workspaces !== prev.workspaces || s.pending !== prev.pending) {
    localStorage.setItem(
      DATA_KEY,
      JSON.stringify({ tasks: s.tasks, workspaces: s.workspaces, pending: s.pending })
    );
  }
  if (s.ideas !== prev.ideas) localStorage.setItem(IDEAS_KEY, JSON.stringify(s.ideas));
});

// Persist the one-time id migration done at load.
if (!isTrayWindow) {
  const s = useTaskStore.getState();
  localStorage.setItem(DATA_KEY, JSON.stringify({ tasks: s.tasks, workspaces: s.workspaces, pending: s.pending }));
  localStorage.setItem(IDEAS_KEY, JSON.stringify(s.ideas));
}
