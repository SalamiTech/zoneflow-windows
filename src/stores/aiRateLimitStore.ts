import { create } from "zustand";

export type AIProviderId = "chatgpt" | "claude";
export type AISlotRole = "primary" | "backup";
export type TrackingMode = "conservative" | "tracked";

export interface AIToolSlot {
  id: string;
  label: string;
  cooldownStart: number | null;
  windowStart: number | null;
  resetWindowMinutes: number;
  messageCount: number;
  estimatedMessageLimit: number;
  warnedAtThreshold: boolean;
  detectedFromClipboard: boolean;
}

export interface AIToolConfig {
  provider: AIProviderId;
  isEnabled: boolean;
  primarySlot: AIToolSlot;
  backupSlot: AIToolSlot;
  activeSlotRole: AISlotRole;
  mode: TrackingMode;
  notifyOnReset: boolean;
  messageWarningThreshold: number;
  clipboardDetectionEnabled: boolean;
  soundOnAutoDetect: boolean;
  showMessageCounts: boolean;
  enableMessageShortcut: boolean;
}

interface AIRateLimitState {
  chatgpt: AIToolConfig;
  claude: AIToolConfig;
  bannerMessage: string;
  discoveryDismissed: boolean;
  updateConfig: (provider: AIProviderId, patch: Partial<AIToolConfig>) => void;
  updateSlot: (provider: AIProviderId, role: AISlotRole, patch: Partial<AIToolSlot>) => void;
  hitLimit: (provider: AIProviderId, detectedFromClipboard?: boolean) => void;
  incrementMessage: (provider: AIProviderId) => void;
  startSession: (provider: AIProviderId) => void;
  switchSlot: (provider: AIProviderId, role: AISlotRole) => void;
  resetSlot: (provider: AIProviderId, role: AISlotRole) => void;
  expireCooldowns: () => void;
  scanClipboardText: (text: string) => void;
  dismissDiscovery: () => void;
}

const STORAGE_KEY = "zoneflow-ai-rate-limit";

const providerLabel: Record<AIProviderId, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
};

const limitPhrases: Record<AIProviderId, string[]> = {
  chatgpt: [
    "you've reached your limit",
    "you've hit the gpt-4 limit",
    "message limit reached",
    "please try again after",
  ],
  claude: [
    "you've reached your usage limit",
    "claude is at capacity",
    "rate limit exceeded",
  ],
};

function createSlot(label: string, resetWindowMinutes: number, estimatedMessageLimit: number): AIToolSlot {
  return {
    id: crypto.randomUUID(),
    label,
    cooldownStart: null,
    windowStart: null,
    resetWindowMinutes,
    messageCount: 0,
    estimatedMessageLimit,
    warnedAtThreshold: false,
    detectedFromClipboard: false,
  };
}

function defaultConfig(provider: AIProviderId): AIToolConfig {
  const isChatGPT = provider === "chatgpt";
  return {
    provider,
    isEnabled: false,
    primarySlot: createSlot("Primary", isChatGPT ? 180 : 300, isChatGPT ? 40 : 50),
    backupSlot: createSlot("Backup", isChatGPT ? 180 : 300, isChatGPT ? 40 : 50),
    activeSlotRole: "primary",
    mode: "conservative",
    notifyOnReset: true,
    messageWarningThreshold: 0.8,
    clipboardDetectionEnabled: true,
    soundOnAutoDetect: true,
    showMessageCounts: true,
    enableMessageShortcut: true,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) throw new Error("missing");
    const parsed = JSON.parse(raw);
    return {
      chatgpt: { ...defaultConfig("chatgpt"), ...parsed.chatgpt },
      claude: { ...defaultConfig("claude"), ...parsed.claude },
      discoveryDismissed: Boolean(parsed.discoveryDismissed),
    };
  } catch {
    return {
      chatgpt: defaultConfig("chatgpt"),
      claude: defaultConfig("claude"),
      discoveryDismissed: false,
    };
  }
}

function saveState(state: AIRateLimitState) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      chatgpt: state.chatgpt,
      claude: state.claude,
      discoveryDismissed: state.discoveryDismissed,
    })
  );
}

function slot(config: AIToolConfig, role: AISlotRole) {
  return role === "primary" ? config.primarySlot : config.backupSlot;
}

function setSlot(config: AIToolConfig, role: AISlotRole, next: AIToolSlot): AIToolConfig {
  return role === "primary" ? { ...config, primarySlot: next } : { ...config, backupSlot: next };
}

export function cooldownEnd(slot: AIToolSlot, mode: TrackingMode) {
  const anchor = mode === "tracked" ? slot.windowStart ?? slot.cooldownStart : slot.cooldownStart;
  return anchor ? anchor + slot.resetWindowMinutes * 60_000 : null;
}

export function slotStatus(slot: AIToolSlot, mode: TrackingMode) {
  const end = cooldownEnd(slot, mode);
  if (!end) return slot.messageCount === 0 && !slot.windowStart ? "UNKNOWN" : "AVAILABLE";
  return end > Date.now() ? "ON_COOLDOWN" : "AVAILABLE";
}

export function timeRemaining(end: number) {
  const seconds = Math.max(0, Math.floor((end - Date.now()) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.max(1, Math.floor((seconds % 3600) / 60));
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

async function notify(title: string, body: string) {
  try {
    const { isPermissionGranted, requestPermission, sendNotification } = await import("@tauri-apps/plugin-notification");
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === "granted";
    if (granted) sendNotification({ title, body });
  } catch {
    // Browser preview mode or notification plugin unavailable.
  }
}

export const useAIRateLimitStore = create<AIRateLimitState>((set, get) => ({
  ...loadState(),
  bannerMessage: "",

  updateConfig: (provider, patch) => {
    set((state) => {
      const next = { ...state, [provider]: { ...state[provider], ...patch } };
      saveState(next as AIRateLimitState);
      return next;
    });
  },

  updateSlot: (provider, role, patch) => {
    set((state) => {
      const config = state[provider];
      const nextSlot = { ...slot(config, role), ...patch };
      const nextConfig = setSlot(config, role, nextSlot);
      const next = { ...state, [provider]: nextConfig };
      saveState(next as AIRateLimitState);
      return next;
    });
  },

  hitLimit: (provider, detectedFromClipboard = false) => {
    const current = get()[provider];
    if (!current.isEnabled) return;

    const activeRole = current.activeSlotRole;
    const active = {
      ...slot(current, activeRole),
      cooldownStart: Date.now(),
      windowStart: current.mode === "tracked" ? slot(current, activeRole).windowStart ?? Date.now() : slot(current, activeRole).windowStart,
      messageCount: 0,
      warnedAtThreshold: false,
      detectedFromClipboard,
    };
    let nextConfig = setSlot(current, activeRole, active);
    const backupRole: AISlotRole = activeRole === "primary" ? "backup" : "primary";
    const backup = slot(nextConfig, backupRole);
    const backupAvailable = slotStatus(backup, nextConfig.mode) !== "ON_COOLDOWN";
    let message: string;

    if (backupAvailable) {
      nextConfig = { ...nextConfig, activeSlotRole: backupRole };
      const reset = cooldownEnd(active, nextConfig.mode);
      message = `${providerLabel[provider]} ${detectedFromClipboard ? "limit detected" : "limit logged"} - switched to ${backup.label}${reset ? `, ${active.label} resets in ${timeRemaining(reset)}` : ""}`;
    } else {
      const resets = [nextConfig.primarySlot, nextConfig.backupSlot]
        .map((s) => cooldownEnd(s, nextConfig.mode))
        .filter((value): value is number => Boolean(value))
        .sort((a, b) => a - b);
      message = resets[0]
        ? `Both ${providerLabel[provider]} accounts limited. Earliest reset in ${timeRemaining(resets[0])}`
        : `Both ${providerLabel[provider]} accounts limited.`;
    }

    set((state) => {
      const next = { ...state, [provider]: nextConfig, bannerMessage: message };
      saveState(next as AIRateLimitState);
      return next;
    });
    notify(providerLabel[provider], message);
  },

  incrementMessage: (provider) => {
    const current = get()[provider];
    if (!current.isEnabled || !current.enableMessageShortcut) return;
    const activeRole = current.activeSlotRole;
    const active = slot(current, activeRole);
    const messageCount = active.messageCount + 1;
    const crossed = messageCount / Math.max(1, active.estimatedMessageLimit) >= current.messageWarningThreshold;
    const nextSlot = { ...active, messageCount, warnedAtThreshold: active.warnedAtThreshold || crossed };
    const nextConfig = setSlot(current, activeRole, nextSlot);
    set((state) => {
      const next = { ...state, [provider]: nextConfig };
      saveState(next as AIRateLimitState);
      return next;
    });
    if (crossed && !active.warnedAtThreshold) {
      notify("AI message warning", `${providerLabel[provider]} at ${Math.round(current.messageWarningThreshold * 100)}% - ${messageCount}/${active.estimatedMessageLimit} messages used`);
    }
  },

  startSession: (provider) => {
    const current = get()[provider];
    if (!current.isEnabled) return;
    const activeRole = current.activeSlotRole;
    const nextSlot = {
      ...slot(current, activeRole),
      windowStart: Date.now(),
      cooldownStart: null,
      messageCount: 0,
      warnedAtThreshold: false,
      detectedFromClipboard: false,
    };
    const nextConfig = setSlot(current, activeRole, nextSlot);
    set((state) => {
      const next = { ...state, [provider]: nextConfig, bannerMessage: `${providerLabel[provider]} session started` };
      saveState(next as AIRateLimitState);
      return next;
    });
  },

  switchSlot: (provider, role) => {
    get().updateConfig(provider, { activeSlotRole: role });
  },

  resetSlot: (provider, role) => {
    get().updateSlot(provider, role, {
      cooldownStart: null,
      windowStart: null,
      messageCount: 0,
      warnedAtThreshold: false,
      detectedFromClipboard: false,
    });
  },

  expireCooldowns: () => {
    (["chatgpt", "claude"] as AIProviderId[]).forEach((provider) => {
      const current = get()[provider];
      if (!current.isEnabled) return;
      (["primary", "backup"] as AISlotRole[]).forEach((role) => {
        const currentSlot = slot(current, role);
        const end = cooldownEnd(currentSlot, current.mode);
        if (end && end <= Date.now()) {
          get().resetSlot(provider, role);
          if (current.notifyOnReset) notify(`${providerLabel[provider]} is ready`, `${currentSlot.label} is available again.`);
        }
      });
    });
  },

  scanClipboardText: (text) => {
    const normalized = text.toLowerCase();
    (["chatgpt", "claude"] as AIProviderId[]).forEach((provider) => {
      const config = get()[provider];
      if (!config.isEnabled || !config.clipboardDetectionEnabled) return;
      if (limitPhrases[provider].some((phrase) => normalized.includes(phrase))) {
        get().hitLimit(provider, true);
      }
    });
  },

  dismissDiscovery: () => {
    set((state) => {
      const next = { ...state, discoveryDismissed: true };
      saveState(next as AIRateLimitState);
      return next;
    });
  },
}));
