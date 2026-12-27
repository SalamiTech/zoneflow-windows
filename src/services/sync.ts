// Cross-platform account sync (main window only). Local stores are the source of
// truth for the UI; this pushes their pending changes and pulls remote ones.
// Contract: see focusflow/supabase/README.md and migration 00008.
import { format } from "date-fns";
import { supabase, isTrayWindow } from "./supabase";
import {
  applyRemote,
  clearPushed,
  markAllDirty,
  markChanged,
  matchByName,
  nextCursor,
  pushQueue,
  type Pending,
  type RemoteRow,
} from "./syncMerge";
import { useTaskStore, type TaskPending } from "../stores/taskStore";
import { isSyncedAlert, useAlertStore } from "../stores/alertStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useTimerStore } from "../stores/timerStore";
import { useAuthStore } from "../stores/authStore";
import { clearSessionOutbox, flushSessionOutbox, remapOutboxWorkspaces } from "../stores/statsStore";
import type { Alert, AppSettings, Idea, Profile, Task, Workspace } from "../types";

const PAGE = 1000;
const OVERLAP_MS = 5000;
const DEBOUNCE_MS = 2000;
const INTERVAL_MS = 5 * 60 * 1000;
const PROFILE_DIRTY_KEY = "zoneflow-profile-dirty";
const cursorKey = (userId: string) => `zoneflow-sync-cursors:${userId}`;

type TableName = "workspaces" | "tasks" | "ideas" | "alerts";
type Cursors = Partial<Record<TableName, string>>;

interface Table<L extends { id: string }> {
  name: TableName;
  get: () => { rows: L[]; pending: Pending<L> };
  set: (rows: L[], pending: Pending<L>) => void;
  toRemote: (row: L, userId: string) => Record<string, unknown>;
  fromRemote: (row: RemoteRow) => L;
}

function taskTable<L extends { id: string }>(
  name: keyof TaskPending,
  toRemote: Table<L>["toRemote"],
  fromRemote: Table<L>["fromRemote"]
): Table<L> {
  return {
    name,
    get: () => {
      const s = useTaskStore.getState();
      return { rows: s[name] as unknown as L[], pending: s.pending[name] as unknown as Pending<L> };
    },
    set: (rows, pending) =>
      useTaskStore.setState((s) => ({ [name]: rows, pending: { ...s.pending, [name]: pending } })),
    toRemote,
    fromRemote,
  };
}

const withoutDeletedAt = ({ deleted_at: _, ...row }: RemoteRow) => row;

// Server sets updated_at itself, so sending the local value is harmless.
const workspacesTable = taskTable<Workspace>(
  "workspaces",
  (w, userId) => ({ ...w, user_id: userId }),
  (r) => withoutDeletedAt(r) as unknown as Workspace
);
const tasksTable = taskTable<Task>(
  "tasks",
  (t, userId) => ({ ...t, user_id: userId }),
  (r) => withoutDeletedAt(r) as unknown as Task
);
const ideasTable = taskTable<Idea>(
  "ideas",
  (i, userId) => ({
    id: i.id,
    user_id: userId,
    text: i.text,
    mode: i.mode,
    workspace_id: i.workspace_id,
    created_at: i.created_at,
  }),
  (r) =>
    ({
      id: r.id,
      user_id: r.user_id,
      text: r.text,
      mode: r.mode ?? "focus",
      workspace_id: r.workspace_id ?? null,
      created_at: r.created_at,
    }) as Idea
);

const pad = (n: number) => String(n).padStart(2, "0");
const parseTime = (t: unknown) => String(t ?? "00:00").split(":").map(Number);

const alertsTable: Table<Alert> = {
  name: "alerts",
  get: () => {
    const s = useAlertStore.getState();
    return { rows: s.alerts.filter(isSyncedAlert), pending: s.pending };
  },
  // Calendar alerts are device-local; keep them as they are.
  set: (rows, pending) => {
    const calendar = useAlertStore.getState().alerts.filter((a) => !isSyncedAlert(a));
    useAlertStore.getState().setSynced([...rows, ...calendar], pending);
  },
  toRemote: (a, userId) => ({
    id: a.id,
    user_id: userId,
    name: a.title,
    icon: a.icon ?? "bell.fill",
    start_time: `${pad(a.startHour)}:${pad(a.startMinute)}:00`,
    end_time: `${pad(a.endHour)}:${pad(a.endMinute)}:00`,
    is_enabled: a.enabled,
    created_at: a.createdAt,
  }),
  fromRemote: (r) => {
    const [startHour, startMinute] = parseTime(r.start_time);
    const [endHour, endMinute] = parseTime(r.end_time);
    return {
      id: r.id,
      title: String(r.name ?? ""),
      icon: String(r.icon ?? "bell.fill"),
      startHour,
      startMinute,
      endHour,
      endMinute,
      enabled: r.is_enabled !== false,
      source: "manual",
      createdAt: String(r.created_at ?? r.updated_at),
    };
  },
};

// Workspaces first: tasks/ideas reference them.
// Each table is only ever fed its own rows, so erasing the row type here is safe.
const TABLES = [workspacesTable, tasksTable, ideasTable, alertsTable] as unknown as Table<{ id: string }>[];

function loadCursors(userId: string): Cursors | null {
  try {
    const raw = localStorage.getItem(cursorKey(userId));
    return raw ? (JSON.parse(raw) as Cursors) : null;
  } catch {
    return null;
  }
}

async function pushTable<L extends { id: string }>(t: Table<L>, userId: string) {
  const { rows, pending } = t.get();
  const queue = pushQueue(rows, pending);
  if (queue.length === 0) return;
  const payload = queue.map(({ row, deletedAt }) => ({ ...t.toRemote(row, userId), deleted_at: deletedAt }));
  const { error } = await supabase.from(t.name).upsert(payload, { onConflict: "id" });
  if (error) throw error;
  const current = t.get();
  t.set(current.rows, clearPushed(current.pending, pending));
}

/** Pulls changes since the cursor; returns every row seen. */
async function pullTable<L extends { id: string }>(
  t: Table<L>,
  userId: string,
  cursors: Cursors
): Promise<RemoteRow[]> {
  // Overlap once per run (clock skew / in-flight commits); page on exact server strings.
  const start = cursors[t.name];
  let cursor = start ? new Date(Date.parse(start) - OVERLAP_MS).toISOString() : undefined;
  const seen: RemoteRow[] = [];
  for (;;) {
    let query = supabase.from(t.name).select("*").eq("user_id", userId);
    if (cursor) query = query.gt("updated_at", cursor);
    const { data, error } = await query.order("updated_at").limit(PAGE);
    if (error) throw error;
    const page = (data ?? []) as RemoteRow[];
    seen.push(...page);
    const current = t.get();
    t.set(applyRemote(current.rows, current.pending, page, t.fromRemote), current.pending);
    cursor = nextCursor(page, cursor);
    if (page.length > 0) cursors[t.name] = cursor;
    if (page.length < PAGE) return seen;
  }
}

/**
 * First sync only: local workspaces that match a remote one by name adopt its id.
 * References are remapped and the local duplicate is dropped (it was never pushed
 * to this account, so no tombstone).
 */
function adoptRemoteWorkspaces(remote: RemoteRow[]) {
  const s = useTaskStore.getState();
  const remap = matchByName(s.workspaces, remote);
  const dropped = Object.keys(remap);
  if (dropped.length === 0) return;
  const fix = (id: string | null) => (id && remap[id]) || id;
  const tasks = s.tasks.filter((t) => t.workspace_id && remap[t.workspace_id]).map((t) => t.id);
  const ideas = s.ideas.filter((i) => i.workspace_id && remap[i.workspace_id]).map((i) => i.id);
  const workspacesPending = { ...s.pending.workspaces };
  for (const id of dropped) delete workspacesPending[id];
  const at = new Date().toISOString();
  useTaskStore.setState({
    workspaces: s.workspaces.filter((w) => !remap[w.id]),
    tasks: s.tasks.map((t) => ({ ...t, workspace_id: fix(t.workspace_id) })),
    ideas: s.ideas.map((i) => ({ ...i, workspace_id: fix(i.workspace_id) })),
    selectedWorkspaceId: fix(s.selectedWorkspaceId),
    pending: {
      workspaces: workspacesPending,
      tasks: markChanged(s.pending.tasks, tasks, at),
      ideas: markChanged(s.pending.ideas, ideas, at),
    },
  });
  remapOutboxWorkspaces(remap);
}

// --- profile prefs -------------------------------------------------------------

const PREF_KEYS = [
  "focusDuration",
  "breakDuration",
  "longBreakDuration",
  "sessionsBeforeLongBreak",
  "soundEnabled",
  "theme",
] as const satisfies readonly (keyof AppSettings)[];

let applyingRemotePrefs = false;

/** Both sides store durations in seconds. */
function prefsToProfile(s: AppSettings): Partial<Profile> {
  return {
    focus_duration: s.focusDuration,
    break_duration: s.breakDuration,
    long_break_duration: s.longBreakDuration,
    sessions_before_long_break: s.sessionsBeforeLongBreak,
    sound_enabled: s.soundEnabled,
    theme: s.theme,
  };
}

function applyProfilePrefs(p: Profile) {
  const remote: Partial<AppSettings> = {
    focusDuration: p.focus_duration,
    breakDuration: p.break_duration,
    longBreakDuration: p.long_break_duration,
    sessionsBeforeLongBreak: p.sessions_before_long_break,
    soundEnabled: p.sound_enabled,
    theme: ["system", "light", "dark"].includes(p.theme) ? p.theme : undefined,
  };
  const { settings, updateSetting } = useSettingsStore.getState();
  const changed = PREF_KEYS.filter((key) => remote[key] != null && remote[key] !== settings[key]);
  if (changed.length === 0) return;
  applyingRemotePrefs = true;
  try {
    for (const key of changed) updateSetting(key, remote[key] as never);
  } finally {
    applyingRemotePrefs = false;
  }
  const s = useSettingsStore.getState().settings;
  const timer = useTimerStore.getState();
  timer.setDurations(s.focusDuration, s.breakDuration, s.longBreakDuration);
  timer.setSessionsBeforeLongBreak(s.sessionsBeforeLongBreak);
}

async function syncProfile(userId: string) {
  if (localStorage.getItem(PROFILE_DIRTY_KEY) === userId) {
    const { error } = await supabase
      .from("profiles")
      .update(prefsToProfile(useSettingsStore.getState().settings))
      .eq("id", userId);
    if (error) throw error;
    localStorage.removeItem(PROFILE_DIRTY_KEY);
  }
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (error) throw error;
  if (localStorage.getItem(PROFILE_DIRTY_KEY) === userId) return; // changed mid-sync; push next run
  useAuthStore.setState({ profile: data as Profile });
  applyProfilePrefs(data as Profile);
}

// --- daily_stats.tasks_done ---------------------------------------------------

let lastTasksDone = "";

async function pushTasksDone(userId: string) {
  const date = format(new Date(), "yyyy-MM-dd");
  const count = useTaskStore.getState().completedTasksToday();
  const key = `${userId}:${date}:${count}`;
  // Don't create empty rows; but do push a drop back to 0 after an earlier push today.
  if (key === lastTasksDone || (count === 0 && !lastTasksDone.startsWith(`${userId}:${date}:`))) return;
  const { error } = await supabase
    .from("daily_stats")
    .upsert({ user_id: userId, date, tasks_done: count }, { onConflict: "user_id,date" });
  if (error) throw error;
  lastTasksDone = key;
}

// --- run loop -------------------------------------------------------------------

async function runSync(userId: string) {
  const saved = loadCursors(userId);
  const cursors: Cursors = { ...saved };
  if (!saved) {
    // First sync for this account on this device: pull workspaces first to dedupe
    // by name, then upload everything local. A failure here retries next run.
    adoptRemoteWorkspaces(await pullTable(workspacesTable, userId, cursors));
    const at = new Date().toISOString();
    for (const t of TABLES) {
      const { rows, pending } = t.get();
      t.set(rows, markAllDirty(rows, pending, at));
    }
  }
  const steps: [string, () => Promise<void>][] = [
    ...TABLES.map((t): [string, () => Promise<void>] => [t.name, async () => {
      await pushTable(t, userId);
      await pullTable(t, userId, cursors);
    }]),
    ["focus_sessions", () => flushSessionOutbox(userId)],
    ["profile", () => syncProfile(userId)],
    ["daily_stats", () => pushTasksDone(userId)],
  ];
  // Each step fails independently; whatever failed retries on the next trigger.
  for (const [name, step] of steps) {
    try {
      await step();
    } catch (e) {
      console.warn(`[sync] ${name} failed:`, e);
    }
    localStorage.setItem(cursorKey(userId), JSON.stringify(cursors));
  }
}

let activeUserId: string | null = null;
let running = false;
let rerun = false;
let debounceTimer: ReturnType<typeof setTimeout> | undefined;
let cleanup: (() => void) | null = null;

export async function syncNow(): Promise<void> {
  const userId = activeUserId;
  if (!userId) return;
  if (running) {
    rerun = true;
    return;
  }
  running = true;
  try {
    await runSync(userId);
  } catch (e) {
    console.warn("[sync] failed:", e);
  } finally {
    running = false;
  }
  if (rerun) {
    rerun = false;
    void syncNow();
  }
}

export function requestSync(delay = DEBOUNCE_MS) {
  if (!activeUserId) return;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => void syncNow(), delay);
}

/** True when `next` has an entry that is new or changed vs `prev` (not just cleared). */
const hasNewChanges = <T>(next: Pending<T>, prev: Pending<T>) =>
  next !== prev && Object.keys(next).some((id) => next[id] !== prev[id]);

export function startSync(userId: string) {
  if (isTrayWindow || activeUserId === userId) return;
  stopSync();
  activeUserId = userId;

  const onFocus = () => requestSync(0);
  const onVisible = () => document.visibilityState === "visible" && requestSync(0);
  window.addEventListener("focus", onFocus);
  window.addEventListener("online", onFocus);
  document.addEventListener("visibilitychange", onVisible);
  const interval = setInterval(() => void syncNow(), INTERVAL_MS);

  const unsubTasks = useTaskStore.subscribe((s, prev) => {
    const keys = Object.keys(s.pending) as (keyof TaskPending)[];
    if (keys.some((k) => hasNewChanges<unknown>(s.pending[k], prev.pending[k]))) requestSync();
  });
  const unsubAlerts = useAlertStore.subscribe((s, prev) => {
    if (hasNewChanges(s.pending, prev.pending)) requestSync();
  });
  const unsubSettings = useSettingsStore.subscribe((s, prev) => {
    if (applyingRemotePrefs || !PREF_KEYS.some((k) => s.settings[k] !== prev.settings[k])) return;
    localStorage.setItem(PROFILE_DIRTY_KEY, userId);
    requestSync();
  });

  cleanup = () => {
    window.removeEventListener("focus", onFocus);
    window.removeEventListener("online", onFocus);
    document.removeEventListener("visibilitychange", onVisible);
    clearInterval(interval);
    clearTimeout(debounceTimer);
    unsubTasks();
    unsubAlerts();
    unsubSettings();
  };
  void syncNow();
}

/** Stops syncing; local data is kept. */
export function stopSync() {
  cleanup?.();
  cleanup = null;
  activeUserId = null;
}

/** After account deletion: forget server cursors and queued uploads for this device. */
export function resetSyncState(userId: string) {
  stopSync();
  localStorage.removeItem(cursorKey(userId));
  localStorage.removeItem(PROFILE_DIRTY_KEY);
  clearSessionOutbox();
}
