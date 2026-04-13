// Discord Rich Presence via IPC
// On Windows, Discord uses a named pipe: \\?\pipe\discord-ipc-0
// We communicate through Tauri's Rust backend for native IPC

import { invoke } from "@tauri-apps/api/core";
import type { TimerMode, TimerState } from "../types";
import { modeLabel } from "../lib/theme";

let updateInterval: ReturnType<typeof setInterval> | null = null;

export function startDiscordPresence(mode: TimerMode, state: TimerState, timeRemaining: number) {
  stopDiscordPresence();

  updateDiscord(mode, state, timeRemaining);

  updateInterval = setInterval(() => {
    // This will be called from the React component with latest state
  }, 15000);
}

export function updateDiscordPresence(mode: TimerMode, state: TimerState, timeRemaining: number) {
  updateDiscord(mode, state, timeRemaining);
}

export function stopDiscordPresence() {
  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }
}

async function updateDiscord(mode: TimerMode, state: TimerState, timeRemaining: number) {
  try {
    const minutes = Math.floor(timeRemaining / 60);
    const details = state === "running"
      ? `${modeLabel(mode)} - ${minutes}m remaining`
      : state === "paused"
        ? `${modeLabel(mode)} - Paused`
        : "Idle";

    await invoke("set_tray_title", {
      title: state === "running" ? `ZoneFlow - ${modeLabel(mode)} ${minutes}m` : "ZoneFlow",
    });

    // Discord IPC would be implemented in Rust backend
    // For now, we update the tray tooltip as a visible indicator
  } catch {
    // Discord not connected or Tauri not available
  }
}
