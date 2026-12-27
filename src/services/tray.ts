import { invoke } from "@tauri-apps/api/core";

/** tray-action payload prefix for "add_task:{text, workspaceId}" sent by the tray popover. */
export const TRAY_ADD_TASK_PREFIX = "add_task:";

export interface TrayMenuPayload {
  greeting: string;
  dateLabel: string;
  timerLabel: string;
  timerRunning: boolean;
  timerMode: "focus" | "break" | "longBreak";
  timerDisplay: string;
  timerProgress: number;
  taskLines: string[];
  remainingTaskCount: number;
  sessions: number;
  focusMinutes: number;
  tasksDone: number;
  alertLines: string[];
}

export const TRAY_SNAPSHOT_KEY = "zoneflow-tray-snapshot";

export async function updateTrayMenu(payload: TrayMenuPayload) {
  try {
    await invoke("update_tray_menu", { payload });
  } catch {
    // Running in web/dev without Tauri backend.
  }
}

export function saveTraySnapshot(payload: TrayMenuPayload) {
  localStorage.setItem(TRAY_SNAPSHOT_KEY, JSON.stringify(payload));
}

export function loadTraySnapshot(): TrayMenuPayload | null {
  try {
    const raw = localStorage.getItem(TRAY_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrayMenuPayload>;
    return {
      greeting: parsed.greeting ?? "Welcome",
      dateLabel: parsed.dateLabel ?? "",
      timerLabel: parsed.timerLabel ?? "Timer idle",
      timerRunning: parsed.timerRunning ?? false,
      timerMode: parsed.timerMode ?? "focus",
      timerDisplay: parsed.timerDisplay ?? "00:00",
      timerProgress: parsed.timerProgress ?? 0,
      taskLines: parsed.taskLines ?? [],
      remainingTaskCount: parsed.remainingTaskCount ?? 0,
      sessions: parsed.sessions ?? 0,
      focusMinutes: parsed.focusMinutes ?? 0,
      tasksDone: parsed.tasksDone ?? 0,
      alertLines: parsed.alertLines ?? [],
    };
  } catch {
    return null;
  }
}
