// Deep link handler for zoneflow:// protocol
// Accepted links (anything else is ignored):
//   zoneflow://spotify/callback?code=...&state=...
//   zoneflow://timer/{start|pause|resume|reset|skip}

import { cancelPendingSpotifyAuth, exchangeCodeForToken } from "./spotify";
import { useTimerStore } from "../stores/timerStore";

const TIMER_ACTIONS = ["start", "pause", "resume", "reset", "skip"] as const;
type TimerAction = (typeof TIMER_ACTIONS)[number];

export function initDeepLinkHandler() {
  // Tauri forwards deep links via window.__handleDeepLink (set in lib.rs)
  (window as unknown as Record<string, unknown>).__handleDeepLink = (url: unknown) => {
    if (typeof url === "string" && url.length <= 2048) handleDeepLink(url);
  };
}

async function handleDeepLink(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (parsed.protocol !== "zoneflow:") return;

  if (parsed.hostname === "spotify" && parsed.pathname === "/callback") {
    const state = parsed.searchParams.get("state");
    const error = parsed.searchParams.get("error");
    if (error) {
      cancelPendingSpotifyAuth(state);
      console.error("Spotify auth error:", error);
      return;
    }
    const code = parsed.searchParams.get("code");
    if (code && !(await exchangeCodeForToken(code, state))) {
      console.error("Spotify callback rejected or token exchange failed");
    }
    return;
  }

  const action = parsed.pathname.replace(/^\//, "");
  if (parsed.hostname === "timer" && (TIMER_ACTIONS as readonly string[]).includes(action)) {
    useTimerStore.getState()[action as TimerAction]();
  }
}
