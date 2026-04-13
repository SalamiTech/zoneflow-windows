import { create } from "zustand";
import type { TimerState, TimerMode } from "../types";
import {
  DEFAULT_FOCUS_DURATION,
  DEFAULT_BREAK_DURATION,
  DEFAULT_LONG_BREAK_DURATION,
  DEFAULT_SESSIONS_BEFORE_LONG_BREAK,
} from "../lib/constants";

interface TimerStoreState {
  state: TimerState;
  mode: TimerMode;
  timeRemaining: number;
  totalDuration: number;
  sessionCount: number;
  consecutiveSessions: number;

  focusDuration: number;
  breakDuration: number;
  longBreakDuration: number;
  sessionsBeforeLongBreak: number;

  intervalId: ReturnType<typeof setInterval> | null;

  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  skip: () => void;
  tick: () => void;
  setDurations: (focus: number, brk: number, longBrk: number) => void;
  setSessionsBeforeLongBreak: (n: number) => void;
  applyPreset: (focus: number, brk: number, longBrk: number) => void;

  // Computed
  displayTime: () => string;
  progress: () => number;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export const useTimerStore = create<TimerStoreState>((set, get) => ({
  state: "idle",
  mode: "focus",
  timeRemaining: DEFAULT_FOCUS_DURATION,
  totalDuration: DEFAULT_FOCUS_DURATION,
  sessionCount: 0,
  consecutiveSessions: 0,

  focusDuration: DEFAULT_FOCUS_DURATION,
  breakDuration: DEFAULT_BREAK_DURATION,
  longBreakDuration: DEFAULT_LONG_BREAK_DURATION,
  sessionsBeforeLongBreak: DEFAULT_SESSIONS_BEFORE_LONG_BREAK,

  intervalId: null,

  start: () => {
    const { state, intervalId } = get();
    if (state === "running") return;
    if (intervalId) clearInterval(intervalId);

    const id = setInterval(() => get().tick(), 1000);
    set({ state: "running", intervalId: id });
  },

  pause: () => {
    const { intervalId } = get();
    if (intervalId) clearInterval(intervalId);
    set({ state: "paused", intervalId: null });
  },

  resume: () => {
    const { intervalId } = get();
    if (intervalId) clearInterval(intervalId);
    const id = setInterval(() => get().tick(), 1000);
    set({ state: "running", intervalId: id });
  },

  reset: () => {
    const { intervalId, focusDuration } = get();
    if (intervalId) clearInterval(intervalId);
    set({
      state: "idle",
      mode: "focus",
      timeRemaining: focusDuration,
      totalDuration: focusDuration,
      intervalId: null,
    });
  },

  skip: () => {
    const { intervalId } = get();
    if (intervalId) clearInterval(intervalId);
    set({ intervalId: null });
    // Trigger transition as if timer completed
    const store = get();
    handleSessionComplete(store, set);
  },

  tick: () => {
    const { timeRemaining } = get();
    if (timeRemaining <= 1) {
      const { intervalId } = get();
      if (intervalId) clearInterval(intervalId);
      set({ timeRemaining: 0, intervalId: null });
      handleSessionComplete(get(), set);
    } else {
      set({ timeRemaining: timeRemaining - 1 });
    }
  },

  setDurations: (focus, brk, longBrk) => {
    const { state, mode } = get();
    const updates: Partial<TimerStoreState> = {
      focusDuration: focus,
      breakDuration: brk,
      longBreakDuration: longBrk,
    };
    if (state === "idle") {
      if (mode === "focus") {
        updates.timeRemaining = focus;
        updates.totalDuration = focus;
      } else if (mode === "break") {
        updates.timeRemaining = brk;
        updates.totalDuration = brk;
      } else {
        updates.timeRemaining = longBrk;
        updates.totalDuration = longBrk;
      }
    }
    set(updates);
  },

  setSessionsBeforeLongBreak: (n) => {
    set({ sessionsBeforeLongBreak: n });
  },

  applyPreset: (focus, brk, longBrk) => {
    const { intervalId } = get();
    if (intervalId) clearInterval(intervalId);
    set({
      focusDuration: focus,
      breakDuration: brk,
      longBreakDuration: longBrk,
      state: "idle",
      mode: "focus",
      timeRemaining: focus,
      totalDuration: focus,
      intervalId: null,
    });
  },

  displayTime: () => formatTime(get().timeRemaining),
  progress: () => {
    const { timeRemaining, totalDuration } = get();
    if (totalDuration === 0) return 0;
    return 1 - timeRemaining / totalDuration;
  },
}));

function handleSessionComplete(
  store: TimerStoreState,
  set: (partial: Partial<TimerStoreState>) => void
) {
  const { mode, consecutiveSessions, sessionsBeforeLongBreak, breakDuration, longBreakDuration, focusDuration, sessionCount } = store;

  if (mode === "focus") {
    const newConsecutive = consecutiveSessions + 1;
    const newCount = sessionCount + 1;
    const isLongBreak = newConsecutive >= sessionsBeforeLongBreak;
    const nextMode: TimerMode = isLongBreak ? "longBreak" : "break";
    const nextDuration = isLongBreak ? longBreakDuration : breakDuration;

    set({
      state: "idle",
      mode: nextMode,
      timeRemaining: nextDuration,
      totalDuration: nextDuration,
      sessionCount: newCount,
      consecutiveSessions: isLongBreak ? 0 : newConsecutive,
    });

    // Send notification
    sendNotification("Focus Complete!", `Time for a ${isLongBreak ? "long " : ""}break.`);
  } else {
    set({
      state: "idle",
      mode: "focus",
      timeRemaining: focusDuration,
      totalDuration: focusDuration,
    });
    sendNotification("Break Over!", "Ready to focus again?");
  }
}

async function sendNotification(title: string, body: string) {
  try {
    const { isPermissionGranted, requestPermission, sendNotification: send } = await import("@tauri-apps/plugin-notification");
    let granted = await isPermissionGranted();
    if (!granted) {
      const permission = await requestPermission();
      granted = permission === "granted";
    }
    if (granted) {
      send({ title, body });
    }
  } catch {
    // Notification plugin not available (dev mode / web)
  }
}
