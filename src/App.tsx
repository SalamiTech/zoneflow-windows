import { useEffect, useState } from "react";
import { AppLayout } from "./components/layout/AppLayout";
import { AuthView } from "./components/auth/AuthView";
import { AmbientSoundEngine } from "./components/integrations/AmbientSounds";
import { DiscordPresenceEngine } from "./components/integrations/DiscordPresence";
import { FocusShieldEngine } from "./components/integrations/FocusShield";
import { AlertsEngine } from "./components/integrations/AlertsEngine";
import { TraySyncEngine } from "./components/integrations/TraySync";
import { FocusGateOverlay } from "./components/focus-shield/FocusGateOverlay";
import { TrayPopoverWindow } from "./components/tray/TrayPopoverWindow";
import { useAuthStore } from "./stores/authStore";
import { useTimerStore } from "./stores/timerStore";
import { useStatsStore } from "./stores/statsStore";
import { useAppStore } from "./stores/appStore";
import { useSettingsStore } from "./stores/settingsStore";
import { useTaskStore } from "./stores/taskStore";
import { useAIRateLimitStore, type AIProviderId } from "./stores/aiRateLimitStore";
import { useAIAPIMonitorStore } from "./stores/aiAPIMonitorStore";
import { initDeepLinkHandler } from "./services/deeplink";
import type { SidebarTab } from "./types";

export default function App() {
  const isTrayMode = new URLSearchParams(window.location.search).get("tray") === "1";
  const { initialize, initialized, user } = useAuthStore();
  const [showAuth, setShowAuth] = useState(false);
  const settings = useSettingsStore((s) => s.settings);
  const setDurations = useTimerStore((s) => s.setDurations);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const fetchTasks = useTaskStore((s) => s.fetchTasks);
  const fetchWorkspaces = useTaskStore((s) => s.fetchWorkspaces);
  const aiRateLimitConfigured = useAIRateLimitStore((s) => s.chatgpt.isEnabled || s.claude.isEnabled);
  const aiAPIConfigured = useAIAPIMonitorStore((s) => s.openAIEnabled || s.anthropicEnabled);

  if (isTrayMode) {
    return <TrayPopoverWindow />;
  }

  // Initialize auth and deep link handler
  useEffect(() => {
    initialize();
    initDeepLinkHandler();
  }, []);

  // Apply saved durations on load
  useEffect(() => {
    setDurations(settings.focusDuration, settings.breakDuration, settings.longBreakDuration);
  }, []);

  // Apply theme
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: light)");
    const applyTheme = () => {
      const resolvedTheme =
        settings.theme === "system" ? (mediaQuery.matches ? "light" : "dark") : settings.theme;
      document.documentElement.setAttribute("data-zf-theme", resolvedTheme);
    };

    applyTheme();

    if (settings.theme === "system") {
      mediaQuery.addEventListener("change", applyTheme);
      return () => mediaQuery.removeEventListener("change", applyTheme);
    }

    return undefined;
  }, [settings.theme]);

  // Show auth if not signed in on first load
  useEffect(() => {
    if (initialized && !user) {
      setShowAuth(true);
    }
  }, [initialized]);

  // Prefetch task/workspace data for tray and timer side panels
  useEffect(() => {
    if (user) {
      fetchTasks();
      fetchWorkspaces();
    }
  }, [user, fetchTasks, fetchWorkspaces]);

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

      if (e.altKey && e.shiftKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        const store = useAIRateLimitStore.getState();
        const provider = chooseAIProvider();
        if (provider) store.hitLimit(provider);
      }

      if (e.altKey && e.shiftKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        const store = useAIRateLimitStore.getState();
        const provider = chooseAIProvider(true);
        if (provider) store.incrementMessage(provider);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!aiRateLimitConfigured) return;
    let lastClipboard = "";
    const interval = window.setInterval(async () => {
      const store = useAIRateLimitStore.getState();
      store.expireCooldowns();
      if (!store.chatgpt.clipboardDetectionEnabled && !store.claude.clipboardDetectionEnabled) return;
      try {
        const text = await navigator.clipboard.readText();
        if (text && text !== lastClipboard) {
          lastClipboard = text;
          store.scanClipboardText(text);
        }
      } catch {
        // Clipboard read permission is user/browser controlled.
      }
    }, 2500);
    return () => window.clearInterval(interval);
  }, [aiRateLimitConfigured]);

  useEffect(() => {
    if (!aiAPIConfigured) return;
    const store = useAIAPIMonitorStore.getState();
    store.refreshKeyStatus();
    store.refreshOpenAIUsage();
    store.refreshAnthropicLimits();
    const interval = window.setInterval(() => {
      const current = useAIAPIMonitorStore.getState();
      current.refreshOpenAIUsage();
      current.refreshAnthropicLimits();
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [aiAPIConfigured]);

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

  // Tray action bridge from Rust menu events
  useEffect(() => {
    let unlisten: (() => void) | null = null;

    import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<string>("tray-action", (event) => {
          const action = event.payload;
          const timerStore = useTimerStore.getState();
          if (action === "start_pause") {
            if (timerStore.state === "idle") timerStore.start();
            else if (timerStore.state === "running") timerStore.pause();
            else timerStore.resume();
          } else if (action === "reset") {
            timerStore.reset();
          } else if (action === "skip") {
            timerStore.skip();
          } else if (action === "open_timer") {
            setActiveTab("timer");
          } else if (action === "open_tasks") {
            setActiveTab("tasks");
          } else if (action === "quick_capture") {
            setActiveTab("tasks");
            setQuickCaptureOpen(true);
          }
        })
      )
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {
        // Tauri event API unavailable in web mode.
      });

    return () => {
      if (unlisten) unlisten();
    };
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
      <FocusShieldEngine />
      <AlertsEngine />
      <TraySyncEngine />
      <FocusGateOverlay />
      {showAuth && !user && <AuthView onClose={() => setShowAuth(false)} />}
    </>
  );
}

function chooseAIProvider(requireMessageShortcut = false): AIProviderId | null {
  const store = useAIRateLimitStore.getState();
  const enabled = (["chatgpt", "claude"] as AIProviderId[]).filter((provider) => {
    const config = store[provider];
    return config.isEnabled && (!requireMessageShortcut || config.enableMessageShortcut);
  });
  return enabled[0] ?? null;
}
