// Discord Rich Presence for Windows
// macOS uses Unix socket /tmp/discord-ipc-0
// Windows uses named pipe \\?\pipe\discord-ipc-0
// IPC implemented in Rust backend; frontend sends state updates via Tauri commands

import { invoke } from "@tauri-apps/api/core";
import type { TimerMode, TimerState } from "../types";
import { modeLabel } from "../lib/theme";

let updateInterval: ReturnType<typeof setInterval> | null = null;
let connected = false;

export async function connectDiscord(): Promise<boolean> {
  try {
    const result = await invoke<boolean>("discord_connect");
    connected = result;
    return result;
  } catch {
    connected = false;
    return false;
  }
}

export async function disconnectDiscord() {
  try {
    await invoke("discord_disconnect");
  } catch { /* not connected */ }
  connected = false;
  stopUpdates();
}

export function startPresenceUpdates(
  getState: () => { mode: TimerMode; state: TimerState; timeRemaining: number; sessionCount: number }
) {
  stopUpdates();
  updatePresence(getState());

  updateInterval = setInterval(() => {
    updatePresence(getState());
  }, 15000); // 15s interval matches macOS
}

export function stopUpdates() {
  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }
}

async function updatePresence(state: {
  mode: TimerMode;
  state: TimerState;
  timeRemaining: number;
  sessionCount: number;
}) {
  const { mode, state: timerState, timeRemaining, sessionCount } = state;
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  const timeStr = `${minutes}:${seconds.toString().padStart(2, "0")}`;

  let details: string;
  let activityState: string;

  if (timerState === "running") {
    details = `${modeLabel(mode)} — ${timeStr} remaining`;
    activityState = mode === "focus" ? "Focusing" : mode === "break" ? "On Break" : "Long Break";
  } else if (timerState === "paused") {
    details = `${modeLabel(mode)} — Paused`;
    activityState = `${modeLabel(mode)} (Paused)`;
  } else {
    details = `${sessionCount} sessions today`;
    activityState = "Idle";
  }

  // Update tray tooltip regardless of Discord connection
  try {
    await invoke("set_tray_title", {
      title: timerState === "running"
        ? `ZoneFlow — ${modeLabel(mode)} ${timeStr}`
        : "ZoneFlow",
    });
  } catch { /* Tauri not available in dev */ }

  // Send to Discord via Rust IPC
  if (connected) {
    try {
      await invoke("discord_set_activity", {
        state: activityState,
        details,
        endTimestamp: timerState === "running"
          ? Math.floor(Date.now() / 1000) + timeRemaining
          : 0,
      });
    } catch {
      connected = false;
    }
  }
}
