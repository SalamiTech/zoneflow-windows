import { create } from "zustand";
import type { AppSettings } from "../types";
import {
  DEFAULT_FOCUS_DURATION,
  DEFAULT_BREAK_DURATION,
  DEFAULT_LONG_BREAK_DURATION,
  DEFAULT_SESSIONS_BEFORE_LONG_BREAK,
} from "../lib/constants";

const STORAGE_KEY = "zoneflow-settings";

function loadSettings(): AppSettings {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return { ...getDefaults(), ...(JSON.parse(saved) as Partial<AppSettings>) };
  } catch { /* ignore */ }
  return getDefaults();
}

function getDefaults(): AppSettings {
  return {
    theme: "system",
    focusDuration: DEFAULT_FOCUS_DURATION,
    breakDuration: DEFAULT_BREAK_DURATION,
    longBreakDuration: DEFAULT_LONG_BREAK_DURATION,
    sessionsBeforeLongBreak: DEFAULT_SESSIONS_BEFORE_LONG_BREAK,
    soundEnabled: true,
    autoStartBreak: false,
    autoStartFocus: false,
    showSystemTray: true,
    autoStartOnLogin: false,
    spotifyEnabled: false,
    spotifyClientId: "",
    spotifyDefaultPlaylistUri: "",
    discordEnabled: false,
    calendarEnabled: false,
    calendarAccessGranted: false,
    calendarProvider: "local",
    calendarName: "",
    calendarAccessToken: "",
    ambientSoundEnabled: false,
    ambientSound: "rain",
    ambientVolume: 0.5,
    focusShieldEnabled: true,
    shieldAutoDnd: true,
    shieldDistractionTracking: true,
    shieldBreakEnforcement: true,
    shieldFocusGate: true,
    shieldStrictMode: false,
    notionToken: "",
    notionDatabaseId: "",
    githubToken: "",
    githubIssueUrl: "",
    linearToken: "",
    linearIssueUrl: "",
  };
}

interface SettingsStoreState {
  settings: AppSettings;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  resetSettings: () => void;
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  settings: loadSettings(),

  updateSetting: (key, value) => {
    const updated = { ...get().settings, [key]: value };
    set({ settings: updated });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  },

  resetSettings: () => {
    const defaults = getDefaults();
    set({ settings: defaults });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
  },
}));
