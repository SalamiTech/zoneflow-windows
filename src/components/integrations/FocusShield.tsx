import { useEffect } from "react";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useTimerStore } from "../../stores/timerStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useFocusShieldStore } from "../../stores/focusShieldStore";

// A blur only counts as a distraction if focus hasn't come back to ZoneFlow
// (main window or tray popover) within this window.
const BLUR_GRACE_MS = 1000;

async function focusIsStillOurs(): Promise<boolean> {
  if (document.hasFocus()) return true;
  try {
    const tray = await WebviewWindow.getByLabel("tray-popover");
    return !!tray && (await tray.isVisible());
  } catch {
    return false;
  }
}

export function FocusShieldEngine() {
  const timerState = useTimerStore((s) => s.state);
  const timerMode = useTimerStore((s) => s.mode);
  const settings = useSettingsStore((s) => s.settings);
  const { isActive, activate, deactivate, registerDistraction, openFocusGate } =
    useFocusShieldStore();

  const shieldShouldBeActive =
    settings.focusShieldEnabled && timerState === "running" && timerMode === "focus";

  useEffect(() => {
    if (shieldShouldBeActive && !isActive) {
      activate();
    } else if (!shieldShouldBeActive && isActive) {
      deactivate();
    }
  }, [shieldShouldBeActive, isActive, activate, deactivate]);

  useEffect(() => {
    if (!isActive || !settings.shieldDistractionTracking) return;

    let pending: ReturnType<typeof setTimeout> | null = null;

    const handleBlur = () => {
      if (pending) return; // blur + visibilitychange for the same switch count once
      pending = setTimeout(async () => {
        pending = null;
        if (await focusIsStillOurs()) return;
        registerDistraction("App Switch");
        const { distractionCount } = useFocusShieldStore.getState();
        if (settings.shieldFocusGate && distractionCount >= 3) {
          openFocusGate();
        }
      }, BLUR_GRACE_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") handleBlur();
    };

    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      if (pending) clearTimeout(pending);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isActive, settings.shieldDistractionTracking, settings.shieldFocusGate, registerDistraction, openFocusGate]);

  return null;
}
