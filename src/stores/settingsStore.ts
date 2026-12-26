import { create } from "zustand";
import type { AppSettings } from "../types";
import {
  DEFAULT_FOCUS_DURATION,
  DEFAULT_BREAK_DURATION,
  DEFAULT_LONG_BREAK_DURATION,
  DEFAULT_SESSIONS_BEFORE_LONG_BREAK,
} from "../lib/constants";
import { loadSecret, saveSecret } from "../services/secureKeys";

const STORAGE_KEY = "zoneflow-settings";

// Token settings are kept in memory and persisted to the OS credential store, never localStorage.
const SECRET_SETTINGS = ["notionToken", "githubToken", "linearToken", "calendarAccessToken"] as const;
type SecretSetting = (typeof SECRET_SETTINGS)[number];
const isSecretSetting = (key: string): key is SecretSetting =>
  (SECRET_SETTINGS as readonly string[]).includes(key);

function persist(settings: AppSettings) {
  const plain: Partial<AppSettings> = { ...settings };
  for (const key of SECRET_SETTINGS) delete plain[key];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plain));
}

const secretWriteTimers: Partial<Record<SecretSetting, ReturnType<typeof setTimeout>>> = {};
function saveSecretSetting(key: SecretSetting, value: string) {
  clearTimeout(secretWriteTimers[key]);
  secretWriteTimers[key] = setTimeout(() => {
    saveSecret(`settings.${key}`, value).catch((e) => console.error(`Failed to store ${key}:`, e));
  }, 500);
}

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
  /** Load tokens from the credential store, migrating legacy plaintext values once. */
  hydrateSecrets: () => Promise<void>;
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  settings: loadSettings(),

  updateSetting: (key, value) => {
    const updated = { ...get().settings, [key]: value };
    set({ settings: updated });
    persist(updated);
    if (isSecretSetting(key)) saveSecretSetting(key, value as string);
  },

  resetSettings: () => {
    const defaults = getDefaults();
    set({ settings: defaults });
    persist(defaults);
    for (const key of SECRET_SETTINGS) saveSecretSetting(key, "");
  },

  hydrateSecrets: async () => {
    const legacy = get().settings;
    const values: Partial<Pick<AppSettings, SecretSetting>> = {};
    for (const key of SECRET_SETTINGS) {
      if (legacy[key]) {
        await saveSecret(`settings.${key}`, legacy[key]);
        values[key] = legacy[key];
      } else {
        values[key] = await loadSecret(`settings.${key}`);
      }
    }
    const updated = { ...get().settings, ...values };
    set({ settings: updated });
    persist(updated); // strips any legacy plaintext tokens from localStorage
  },
}));
