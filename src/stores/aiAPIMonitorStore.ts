import { create } from "zustand";
import { hasSecret, loadSecret } from "../services/secureKeys";

export interface OpenAIUsageSnapshot {
  dailyTokens: number;
  dailyRequests: number;
  monthlyCostUSD: number;
  updatedAt: number | null;
}

export interface AnthropicRateSnapshot {
  requestsLimit: number;
  requestsRemaining: number;
  requestsReset: string | null;
  tokensLimit: number;
  tokensRemaining: number;
  tokensReset: string | null;
  updatedAt: number | null;
}

interface AIAPIMonitorState {
  openAIEnabled: boolean;
  anthropicEnabled: boolean;
  openAIMonthlyBudgetUSD: number;
  openAIPollIntervalMinutes: number;
  anthropicPollIntervalMinutes: number;
  requestsWarningThreshold: number;
  tokensWarningThreshold: number;
  openAIHasKey: boolean;
  anthropicHasKey: boolean;
  openAIUsage: OpenAIUsageSnapshot;
  anthropicUsage: AnthropicRateSnapshot;
  lastError: string;
  update: (patch: Partial<AIAPIMonitorState>) => void;
  refreshKeyStatus: () => Promise<void>;
  refreshOpenAIUsage: () => Promise<void>;
  refreshAnthropicLimits: () => Promise<void>;
}

const STORAGE_KEY = "zoneflow-ai-api-monitor";

const emptyOpenAI: OpenAIUsageSnapshot = {
  dailyTokens: 0,
  dailyRequests: 0,
  monthlyCostUSD: 0,
  updatedAt: null,
};

const emptyAnthropic: AnthropicRateSnapshot = {
  requestsLimit: 0,
  requestsRemaining: 0,
  requestsReset: null,
  tokensLimit: 0,
  tokensRemaining: 0,
  tokensReset: null,
  updatedAt: null,
};

function loadConfig() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function saveConfig(state: AIAPIMonitorState) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      openAIEnabled: state.openAIEnabled,
      anthropicEnabled: state.anthropicEnabled,
      openAIMonthlyBudgetUSD: state.openAIMonthlyBudgetUSD,
      openAIPollIntervalMinutes: state.openAIPollIntervalMinutes,
      anthropicPollIntervalMinutes: state.anthropicPollIntervalMinutes,
      requestsWarningThreshold: state.requestsWarningThreshold,
      tokensWarningThreshold: state.tokensWarningThreshold,
    })
  );
}

function sumNumericValues(payload: unknown, keys: Set<string>): number {
  if (Array.isArray(payload)) return payload.reduce((sum, item) => sum + sumNumericValues(item, keys), 0);
  if (!payload || typeof payload !== "object") return 0;
  return Object.entries(payload as Record<string, unknown>).reduce((sum, [key, value]) => {
    const own = keys.has(key.toLowerCase()) && typeof value === "number" ? value : 0;
    return sum + own + sumNumericValues(value, keys);
  }, 0);
}

async function notify(title: string, body: string) {
  try {
    const { isPermissionGranted, requestPermission, sendNotification } = await import("@tauri-apps/plugin-notification");
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === "granted";
    if (granted) sendNotification({ title, body });
  } catch {
    // Preview mode.
  }
}

export const useAIAPIMonitorStore = create<AIAPIMonitorState>((set, get) => ({
  openAIEnabled: false,
  anthropicEnabled: false,
  openAIMonthlyBudgetUSD: 20,
  openAIPollIntervalMinutes: 60,
  anthropicPollIntervalMinutes: 5,
  requestsWarningThreshold: 0.2,
  tokensWarningThreshold: 0.2,
  openAIHasKey: false,
  anthropicHasKey: false,
  openAIUsage: emptyOpenAI,
  anthropicUsage: emptyAnthropic,
  lastError: "",
  ...loadConfig(),

  update: (patch) => {
    set((state) => {
      const next = { ...state, ...patch };
      saveConfig(next);
      return next;
    });
  },

  refreshKeyStatus: async () => {
    const [openAIHasKey, anthropicHasKey] = await Promise.all([
      hasSecret("openai-admin-key"),
      hasSecret("anthropic-api-key"),
    ]);
    set({ openAIHasKey, anthropicHasKey });
  },

  refreshOpenAIUsage: async () => {
    const state = get();
    if (!state.openAIEnabled) return;
    if (
      state.openAIUsage.updatedAt &&
      Date.now() - state.openAIUsage.updatedAt < Math.max(15, state.openAIPollIntervalMinutes) * 60_000
    ) {
      return;
    }
    const key = await loadSecret("openai-admin-key");
    if (!key) {
      set({ openAIHasKey: false });
      return;
    }

    try {
      const now = Math.floor(Date.now() / 1000);
      const dayStart = Math.floor(new Date().setHours(0, 0, 0, 0) / 1000);
      const monthStartDate = new Date();
      monthStartDate.setDate(1);
      monthStartDate.setHours(0, 0, 0, 0);
      const monthStart = Math.floor(monthStartDate.getTime() / 1000);

      const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
      const [usage, costs] = await Promise.all([
        fetch(`https://api.openai.com/v1/organization/usage/completions?start_time=${dayStart}&end_time=${now}&bucket_width=1d`, { headers }).then((r) => r.json()),
        fetch(`https://api.openai.com/v1/organization/costs?start_time=${monthStart}&end_time=${now}&bucket_width=1d`, { headers }).then((r) => r.json()),
      ]);

      const dailyTokens = Math.round(sumNumericValues(usage, new Set(["input_tokens", "output_tokens", "input_cached_tokens"])));
      const dailyRequests = Math.round(sumNumericValues(usage, new Set(["num_model_requests", "requests"])));
      const monthlyCostUSD = sumNumericValues(costs, new Set(["value", "amount"]));
      set({
        openAIHasKey: true,
        openAIUsage: { dailyTokens, dailyRequests, monthlyCostUSD, updatedAt: Date.now() },
        lastError: "",
      });

      if (state.openAIMonthlyBudgetUSD > 0 && monthlyCostUSD / state.openAIMonthlyBudgetUSD >= 0.8) {
        notify("OpenAI spend warning", `OpenAI spend is $${monthlyCostUSD.toFixed(2)} of $${state.openAIMonthlyBudgetUSD.toFixed(2)}`);
      }
    } catch (error) {
      set({ lastError: `OpenAI refresh failed: ${error instanceof Error ? error.message : "Unknown error"}` });
    }
  },

  refreshAnthropicLimits: async () => {
    const state = get();
    if (!state.anthropicEnabled) return;
    if (
      state.anthropicUsage.updatedAt &&
      Date.now() - state.anthropicUsage.updatedAt < Math.max(1, state.anthropicPollIntervalMinutes) * 60_000
    ) {
      return;
    }
    const key = await loadSecret("anthropic-api-key");
    if (!key) {
      set({ anthropicHasKey: false });
      return;
    }

    try {
      const response = await fetch("https://api.anthropic.com/v1/models", {
        headers: {
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        },
      });

      const requestsLimit = Number(response.headers.get("anthropic-ratelimit-requests-limit") ?? 0);
      const requestsRemaining = Number(response.headers.get("anthropic-ratelimit-requests-remaining") ?? 0);
      const tokensLimit = Number(response.headers.get("anthropic-ratelimit-tokens-limit") ?? 0);
      const tokensRemaining = Number(response.headers.get("anthropic-ratelimit-tokens-remaining") ?? 0);
      set({
        anthropicHasKey: true,
        anthropicUsage: {
          requestsLimit,
          requestsRemaining,
          requestsReset: response.headers.get("anthropic-ratelimit-requests-reset"),
          tokensLimit,
          tokensRemaining,
          tokensReset: response.headers.get("anthropic-ratelimit-tokens-reset"),
          updatedAt: Date.now(),
        },
        lastError: "",
      });

      if (requestsLimit > 0 && requestsRemaining / requestsLimit < state.requestsWarningThreshold) {
        notify("Anthropic requests low", `Only ${requestsRemaining} requests left this window`);
      }
      if (tokensLimit > 0 && tokensRemaining / tokensLimit < state.tokensWarningThreshold) {
        notify("Anthropic tokens low", `Only ${tokensRemaining.toLocaleString()} tokens left`);
      }
    } catch (error) {
      set({ lastError: `Anthropic refresh failed: ${error instanceof Error ? error.message : "Unknown error"}` });
    }
  },
}));
