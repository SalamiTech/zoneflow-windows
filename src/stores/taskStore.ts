import { create } from "zustand";
import type { Task, Idea, Workspace } from "../types";
import { supabase } from "../services/supabase";
import { useAuthStore } from "./authStore";

interface TaskStoreState {
  tasks: Task[];
  ideas: Idea[];
  workspaces: Workspace[];
  selectedWorkspaceId: string | null;
  loading: boolean;

  // Tasks
  fetchTasks: () => Promise<void>;
  addTask: (text: string, workspaceId?: string | null) => Promise<void>;
  toggleTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  updateTask: (id: string, text: string) => Promise<void>;
  reorderTasks: (tasks: Task[]) => void;

  // Ideas
  fetchIdeas: () => Promise<void>;
  addIdea: (text: string) => Promise<void>;
  deleteIdea: (id: string) => Promise<void>;
  convertIdeaToTask: (id: string) => Promise<void>;

  // Workspaces
  fetchWorkspaces: () => Promise<void>;
  addWorkspace: (name: string, colorHex: string) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;
  setSelectedWorkspace: (id: string | null) => void;

  // Computed
  filteredTasks: () => Task[];
  completedTasksToday: () => number;
}

export const useTaskStore = create<TaskStoreState>((set, get) => ({
  tasks: [],
  ideas: [],
  workspaces: [],
  selectedWorkspaceId: null,
  loading: false,

  fetchTasks: async () => {
    const user = useAuthStore.getState().user;
    if (!user) return;
    set({ loading: true });
    const { data } = await supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true });
    set({ tasks: (data ?? []) as Task[], loading: false });
  },

  addTask: async (text, workspaceId) => {
    const user = useAuthStore.getState().user;
    if (!user) return;
    const { tasks } = get();
    const newTask: Partial<Task> = {
      user_id: user.id,
      text,
      workspace_id: workspaceId ?? get().selectedWorkspaceId,
      is_done: false,
      sort_order: tasks.length,
    };
    const { data } = await supabase.from("tasks").insert(newTask).select().single();
    if (data) set({ tasks: [...tasks, data as Task] });
  },

  toggleTask: async (id) => {
    const { tasks } = get();
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    const now = new Date().toISOString();
    const updates = {
      is_done: !task.is_done,
      completed_at: !task.is_done ? now : null,
    };
    await supabase.from("tasks").update(updates).eq("id", id);
    set({
      tasks: tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    });
  },

  deleteTask: async (id) => {
    await supabase.from("tasks").delete().eq("id", id);
    set({ tasks: get().tasks.filter((t) => t.id !== id) });
  },

  updateTask: async (id, text) => {
    await supabase.from("tasks").update({ text }).eq("id", id);
    set({
      tasks: get().tasks.map((t) => (t.id === id ? { ...t, text } : t)),
    });
  },

  reorderTasks: (tasks) => set({ tasks }),

  fetchIdeas: async () => {
    const user = useAuthStore.getState().user;
    if (!user) return;
    // Ideas stored locally for now — can add Supabase table later
    // For cross-platform sync, we'll use a simple approach
  },

  addIdea: async (text) => {
    const { ideas } = get();
    const newIdea: Idea = {
      id: crypto.randomUUID(),
      user_id: useAuthStore.getState().user?.id ?? "",
      text,
      created_at: new Date().toISOString(),
      converted_to_task: false,
    };
    set({ ideas: [newIdea, ...ideas] });
  },

  deleteIdea: async (id) => {
    set({ ideas: get().ideas.filter((i) => i.id !== id) });
  },

  convertIdeaToTask: async (id) => {
    const { ideas } = get();
    const idea = ideas.find((i) => i.id === id);
    if (!idea) return;
    await get().addTask(idea.text);
    set({
      ideas: ideas.map((i) => (i.id === id ? { ...i, converted_to_task: true } : i)),
    });
  },

  fetchWorkspaces: async () => {
    const user = useAuthStore.getState().user;
    if (!user) return;
    const { data } = await supabase
      .from("workspaces")
      .select("*")
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true });
    set({ workspaces: (data ?? []) as Workspace[] });
  },

  addWorkspace: async (name, colorHex) => {
    const user = useAuthStore.getState().user;
    if (!user) return;
    const { workspaces } = get();
    const { data } = await supabase
      .from("workspaces")
      .insert({
        user_id: user.id,
        name,
        color_hex: colorHex,
        sort_order: workspaces.length,
      })
      .select()
      .single();
    if (data) set({ workspaces: [...workspaces, data as Workspace] });
  },

  deleteWorkspace: async (id) => {
    await supabase.from("workspaces").delete().eq("id", id);
    set({ workspaces: get().workspaces.filter((w) => w.id !== id) });
    if (get().selectedWorkspaceId === id) set({ selectedWorkspaceId: null });
  },

  setSelectedWorkspace: (id) => set({ selectedWorkspaceId: id }),

  filteredTasks: () => {
    const { tasks, selectedWorkspaceId } = get();
    if (!selectedWorkspaceId) return tasks;
    return tasks.filter((t) => t.workspace_id === selectedWorkspaceId);
  },

  completedTasksToday: () => {
    const today = new Date().toISOString().split("T")[0];
    return get().tasks.filter(
      (t) => t.is_done && t.completed_at?.startsWith(today)
    ).length;
  },
}));
