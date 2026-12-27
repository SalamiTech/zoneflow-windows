import { create } from "zustand";
import type { TimerState, TimerMode } from "../types";
import {
  DEFAULT_FOCUS_DURATION,
  DEFAULT_BREAK_DURATION,
  DEFAULT_LONG_BREAK_DURATION,
  DEFAULT_SESSIONS_BEFORE_LONG_BREAK,
} from "../lib/constants";
import { useSettingsStore } from "./settingsStore";
import { useStatsStore } from "./statsStore";
import { logFocusToGitHub, logFocusToLinear } from "../services/github-linear";

interface TimerStoreState {
  state: TimerState;
  mode: TimerMode;
  timeRemaining: number;
  totalDuration: number;
  sessionCount: number;
  consecutiveSessions: number;
  /** Epoch ms when the running timer hits zero; null unless running. */
  endAt: number | null;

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

type SetState = (partial: Partial<TimerStoreState>) => void;

const PERSIST_KEY = "zoneflow-timer";
const PERSISTED_FIELDS = [
  "state",
  "mode",
  "timeRemaining",
  "totalDuration",
  "sessionCount",
  "consecutiveSessions",
  "endAt",
] as const;
type PersistedTimer = Pick<TimerStoreState, (typeof PERSISTED_FIELDS)[number]>;

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function secondsUntil(endAt: number): number {
  return Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
}

export const useTimerStore = create<TimerStoreState>((set, get) => ({
  state: "idle",
  mode: "focus",
  timeRemaining: DEFAULT_FOCUS_DURATION,
  totalDuration: DEFAULT_FOCUS_DURATION,
  sessionCount: 0,
  consecutiveSessions: 0,
  endAt: null,

  focusDuration: DEFAULT_FOCUS_DURATION,
  breakDuration: DEFAULT_BREAK_DURATION,
  longBreakDuration: DEFAULT_LONG_BREAK_DURATION,
  sessionsBeforeLongBreak: DEFAULT_SESSIONS_BEFORE_LONG_BREAK,

  intervalId: null,

  start: () => {
    const { state, intervalId, timeRemaining } = get();
    if (state === "running") return;
    if (intervalId) clearInterval(intervalId);

    const id = setInterval(() => get().tick(), 1000);
    set({ state: "running", endAt: Date.now() + timeRemaining * 1000, intervalId: id });
  },

  pause: () => {
    const { intervalId, endAt, state } = get();
    if (state !== "running") return;
    if (intervalId) clearInterval(intervalId);
    set({
      state: "paused",
      timeRemaining: endAt ? secondsUntil(endAt) : get().timeRemaining,
      endAt: null,
      intervalId: null,
    });
  },

  resume: () => get().start(),

  reset: () => {
    const { intervalId, focusDuration } = get();
    if (intervalId) clearInterval(intervalId);
    set({
      state: "idle",
      mode: "focus",
      timeRemaining: focusDuration,
      totalDuration: focusDuration,
      endAt: null,
      intervalId: null,
    });
  },

  // Moves to the next mode without counting the current one as completed.
  skip: () => {
    const { intervalId, mode, breakDuration, focusDuration } = get();
    if (intervalId) clearInterval(intervalId);
    const nextMode: TimerMode = mode === "focus" ? "break" : "focus";
    const nextDuration = nextMode === "focus" ? focusDuration : breakDuration;
    set({
      state: "idle",
      mode: nextMode,
      timeRemaining: nextDuration,
      totalDuration: nextDuration,
      endAt: null,
      intervalId: null,
    });
  },

  tick: () => {
    const { endAt, state } = get();
    if (state !== "running" || !endAt) return;
    const remaining = secondsUntil(endAt);
    if (remaining === 0) {
      const { intervalId } = get();
      if (intervalId) clearInterval(intervalId);
      set({ timeRemaining: 0, endAt: null, intervalId: null });
      handleSessionComplete(get(), set);
    } else if (remaining !== get().timeRemaining) {
      set({ timeRemaining: remaining });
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
      const duration = mode === "focus" ? focus : mode === "break" ? brk : longBrk;
      updates.timeRemaining = duration;
      updates.totalDuration = duration;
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
      endAt: null,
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

/**
 * Restore a running/paused timer saved by a previous launch and keep persisting it.
 * Call once from the main window only (after auth is ready, so a session that
 * finished while the app was closed can still be recorded).
 */
export function restoreTimer() {
  try {
    const saved = JSON.parse(localStorage.getItem(PERSIST_KEY) ?? "null") as PersistedTimer | null;
    if (saved && (saved.state === "running" || saved.state === "paused")) {
      const store = useTimerStore.getState();
      useTimerStore.setState({ ...saved, state: "paused", endAt: null });
      if (saved.state === "running" && saved.endAt) {
        const remaining = secondsUntil(saved.endAt);
        useTimerStore.setState({ timeRemaining: remaining, endAt: saved.endAt });
        if (remaining === 0) {
          useTimerStore.setState({ state: "idle", endAt: null });
          handleSessionComplete(useTimerStore.getState(), useTimerStore.setState);
        } else {
          // start() recomputes endAt from the remaining seconds (same deadline, rounded up).
          store.start();
        }
      }
    }
  } catch {
    localStorage.removeItem(PERSIST_KEY);
  }

  useTimerStore.subscribe((s, prev) => {
    if (PERSISTED_FIELDS.some((key) => key !== "timeRemaining" && s[key] !== prev[key]) || s.state === "paused") {
      const snapshot = Object.fromEntries(PERSISTED_FIELDS.map((key) => [key, s[key]]));
      localStorage.setItem(PERSIST_KEY, JSON.stringify(snapshot));
    }
  });
}

function handleSessionComplete(store: TimerStoreState, set: SetState) {
  const {
    mode,
    consecutiveSessions,
    sessionsBeforeLongBreak,
    breakDuration,
    longBreakDuration,
    focusDuration,
    sessionCount,
    totalDuration,
  } = store;
  const settings = useSettingsStore.getState().settings;

  if (mode === "focus") {
    const newConsecutive = consecutiveSessions + 1;
    const isLongBreak = newConsecutive >= sessionsBeforeLongBreak;
    const nextDuration = isLongBreak ? longBreakDuration : breakDuration;

    set({
      state: "idle",
      mode: isLongBreak ? "longBreak" : "break",
      timeRemaining: nextDuration,
      totalDuration: nextDuration,
      sessionCount: sessionCount + 1,
      consecutiveSessions: isLongBreak ? 0 : newConsecutive,
    });

    useStatsStore.getState().recordSession("focus", totalDuration);
    const minutes = Math.round(totalDuration / 60);
    if (settings.githubToken && settings.githubIssueUrl) void logFocusToGitHub(settings.githubToken, settings.githubIssueUrl, minutes);
    if (settings.linearToken && settings.linearIssueUrl) void logFocusToLinear(settings.linearToken, settings.linearIssueUrl, minutes);
    sendNotification("Focus Complete!", `Time for a ${isLongBreak ? "long " : ""}break.`);
    if (settings.autoStartBreak) useTimerStore.getState().start();
  } else {
    set({
      state: "idle",
      mode: "focus",
      timeRemaining: focusDuration,
      totalDuration: focusDuration,
    });
    sendNotification("Break Over!", "Ready to focus again?");
    if (settings.autoStartFocus) useTimerStore.getState().start();
  }

  if (settings.soundEnabled) playChime();
}

function playChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.8);
    osc.onended = () => ctx.close();
  } catch {
    // Audio unavailable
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
