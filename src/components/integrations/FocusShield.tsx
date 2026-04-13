import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTimerStore } from "../../stores/timerStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useFocusShieldStore } from "../../stores/focusShieldStore";

export function FocusShieldEngine() {
  const timerState = useTimerStore((s) => s.state);
  const timerMode = useTimerStore((s) => s.mode);
  const settings = useSettingsStore((s) => s.settings);
  const {
    isActive,
    distractionCount,
    activate,
    deactivate,
    registerDistraction,
    openFocusGate,
    setDndState,
  } = useFocusShieldStore();

  const shieldShouldBeActive =
    settings.focusShieldEnabled && timerState === "running" && timerMode === "focus";

  useEffect(() => {
    if (shieldShouldBeActive && !isActive) {
      activate();
    } else if (!shieldShouldBeActive && isActive) {
      deactivate();
    }
  }, [shieldShouldBeActive, isActive, activate, deactivate]);

  const checkFocusAssistState = () =>
    invoke<{ supported: boolean; enabled: boolean }>("get_focus_assist_state")
      .then((state) => setDndState(state.supported, state.enabled))
      .catch(() => setDndState(false, false));

  useEffect(() => {
    checkFocusAssistState();
  }, []);

  useEffect(() => {
    if (!settings.shieldAutoDnd) return;
    if (!shieldShouldBeActive && !isActive) return;

    invoke<boolean>("set_focus_assist", { enabled: shieldShouldBeActive })
      .then(() => checkFocusAssistState())
      .catch(() => setDndState(false, false));
  }, [settings.shieldAutoDnd, shieldShouldBeActive, isActive, setDndState]);

  useEffect(() => {
    if (!isActive || !settings.shieldDistractionTracking) return;

    const handleDistraction = () => {
      registerDistraction("App Switch");
      if (settings.shieldFocusGate && distractionCount + 1 >= 3) {
        openFocusGate();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        handleDistraction();
      }
    };

    window.addEventListener("blur", handleDistraction);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("blur", handleDistraction);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    isActive,
    settings.shieldDistractionTracking,
    settings.shieldFocusGate,
    distractionCount,
    registerDistraction,
    openFocusGate,
  ]);

  return null;
}
