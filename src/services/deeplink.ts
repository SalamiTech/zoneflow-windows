// Deep link handler for zoneflow:// protocol
// Catches Spotify OAuth callback: zoneflow://spotify/callback?code=...

import { exchangeCodeForToken } from "./spotify";
import { useTimerStore } from "../stores/timerStore";

export function initDeepLinkHandler() {
  // Tauri forwards deep links via window.__handleDeepLink (set in lib.rs)
  (window as unknown as Record<string, unknown>).__handleDeepLink = (url: string) => {
    handleDeepLink(url);
  };
}

async function handleDeepLink(url: string) {
  try {
    const parsed = new URL(url);

    // Spotify OAuth callback
    if (parsed.hostname === "spotify" && parsed.pathname === "/callback") {
      const code = parsed.searchParams.get("code");
      if (code) {
        const success = await exchangeCodeForToken(code);
        if (success) {
          console.log("Spotify connected successfully");
        } else {
          console.error("Failed to exchange Spotify code for token");
        }
      }

      const error = parsed.searchParams.get("error");
      if (error) {
        console.error("Spotify auth error:", error);
      }
      return;
    }

    if (parsed.hostname === "timer") {
      const timer = useTimerStore.getState();
      switch (parsed.pathname.replace(/^\//, "")) {
        case "start":
          timer.start();
          break;
        case "pause":
          timer.pause();
          break;
        case "resume":
          timer.resume();
          break;
        case "reset":
          timer.reset();
          break;
        case "skip":
          timer.skip();
          break;
        default:
          console.warn("Unsupported timer deep link:", url);
      }
    }
  } catch (e) {
    console.error("Failed to parse deep link:", e);
  }
}
