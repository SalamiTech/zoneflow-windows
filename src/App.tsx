import { useEffect, useState } from "react";
import { AppLayout } from "./components/layout/AppLayout";
import { AuthView } from "./components/auth/AuthView";
import { AmbientSoundEngine } from "./components/integrations/AmbientSounds";
import { DiscordPresenceEngine } from "./components/integrations/DiscordPresence";
import { useAuthStore } from "./stores/authStore";
import { useTimerStore } from "./stores/timerStore";
import { useStatsStore } from "./stores/statsStore";
import { useAppStore } from "./stores/appStore";
import { useSettingsStore } from "./stores/settingsStore";
import { initDeepLinkHandler } from "./services/deeplink";
import type { SidebarTab } from "./types";

export default function App() {
  const { initialize, initialized, user } = useAuthStore();
  const [showAuth, setShowAuth] = useState(false);
  const settings = useSettingsStore((s) => s.settings);
  const setDurations = useTimerStore((s) => s.setDurations);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);

  // Initialize auth and deep link handler
  useEffect(() => {
    initialize();
    initDeepLinkHandler();
  }, []);

  // Apply saved durations on load
  useEffect(() => {
    setDurations(settings.focusDuration, settings.breakDuration, settings.longBreakDuration);
  }, []);

  // Show auth if not signed in on first load
  useEffect(() => {
    if (initialized && !user) {
      setShowAuth(true);
    }
  }, [initialized]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore when typing in inputs
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const timerStore = useTimerStore.getState();

      if (e.code === "Space" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (timerStore.state === "idle") timerStore.start();
        else if (timerStore.state === "running") timerStore.pause();
        else if (timerStore.state === "paused") timerStore.resume();
      }

      if (e.code === "Escape") {
        const quickCapture = useAppStore.getState().quickCaptureOpen;
        if (quickCapture) {
          setQuickCaptureOpen(false);
        } else {
          timerStore.reset();
        }
      }

      // Ctrl+1-6 navigation
      if (e.ctrlKey && e.key >= "1" && e.key <= "6") {
        e.preventDefault();
        const tabs: SidebarTab[] = ["timer", "tasks", "ideas", "stats", "focusScore", "rooms"];
        const idx = parseInt(e.key) - 1;
        if (idx < tabs.length) setActiveTab(tabs[idx]);
      }

      // Ctrl+N: New task
      if (e.ctrlKey && e.key === "n") {
        e.preventDefault();
        setActiveTab("tasks");
      }

      // Ctrl+Shift+C: Quick capture
      if (e.ctrlKey && e.shiftKey && e.key === "C") {
        e.preventDefault();
        setQuickCaptureOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Record completed sessions
  useEffect(() => {
    const unsub = useTimerStore.subscribe((state, prevState) => {
      if (
        prevState.mode === "focus" &&
        (state.mode === "break" || state.mode === "longBreak") &&
        state.state === "idle"
      ) {
        useStatsStore.getState().recordSession("focus", prevState.totalDuration);
      }
    });
    return unsub;
  }, []);

  if (!initialized) {
    return (
      <div className="flex items-center justify-center h-full bg-zf-bg">
        <div className="text-zf-accent font-mono text-lg animate-pulse">ZoneFlow</div>
      </div>
    );
  }

  return (
    <>
      <AppLayout />
      <AmbientSoundEngine />
      <DiscordPresenceEngine />
      {showAuth && !user && <AuthView onClose={() => setShowAuth(false)} />}
    </>
  );
}
