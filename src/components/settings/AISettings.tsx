import { useEffect, useState } from "react";
import {
  cooldownEnd,
  slotStatus,
  timeRemaining,
  useAIRateLimitStore,
  type AIProviderId,
  type AISlotRole,
  type AIToolConfig,
  type AIToolSlot,
} from "../../stores/aiRateLimitStore";
import { useAIAPIMonitorStore } from "../../stores/aiAPIMonitorStore";
import { saveSecret } from "../../services/secureKeys";
import { Cpu } from "lucide-react";
import { SettingsSection, SettingsToggle } from "./SettingsControls";

export function AISettings() {
  const aiRateLimit = useAIRateLimitStore();
  const aiAPI = useAIAPIMonitorStore();
  const [openAIAdminKey, setOpenAIAdminKey] = useState("");
  const [anthropicAPIKey, setAnthropicAPIKey] = useState("");

  useEffect(() => {
    aiAPI.refreshKeyStatus();
  }, []);

  return (
    <>
      <SettingsSection title="AI RATE LIMITS">
        {!aiRateLimit.discoveryDismissed && !aiRateLimit.chatgpt.isEnabled && !aiRateLimit.claude.isEnabled && (
          <div className="rounded-lg border border-zf-accent/20 bg-zf-accent/10 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Cpu size={15} className="text-zf-accent" />
              <div>
                <div className="text-sm font-semibold">New: AI Rate Tracker</div>
                <div className="text-xs text-zf-text-secondary">
                  Track ChatGPT and Claude cooldowns from the Windows app.
                </div>
              </div>
            </div>
            <button
              onClick={aiRateLimit.dismissDiscovery}
              className="px-2 py-1 rounded-md bg-zf-surface-light text-xs"
            >
              Dismiss
            </button>
          </div>
        )}

        <p className="text-xs text-zf-text-secondary">
          Alt+Shift+L logs a limit hit. Alt+Shift+M adds one message to the active slot.
          Clipboard detection scans text locally for common limit messages.
        </p>

        <AIRateProviderSettings provider="chatgpt" config={aiRateLimit.chatgpt} />
        <AIRateProviderSettings provider="claude" config={aiRateLimit.claude} />

        {aiRateLimit.bannerMessage && (
          <div className="rounded-lg bg-zf-surface-light px-3 py-2 text-xs text-zf-text-secondary">
            {aiRateLimit.bannerMessage}
          </div>
        )}
      </SettingsSection>

      <SettingsSection title="API USAGE MONITOR">
        <p className="text-xs text-zf-text-secondary">
          Keys are stored with Tauri Stronghold. OpenAI monitoring requires an Admin key for
          organization usage and cost endpoints.
        </p>

        <div className="rounded-lg border border-zf-divider bg-zf-surface-light p-3 space-y-3">
          <SettingsToggle
            label="OpenAI API usage"
            value={aiAPI.openAIEnabled}
            onChange={(value) => aiAPI.update({ openAIEnabled: value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
            <input
              type="password"
              value={openAIAdminKey}
              onChange={(event) => setOpenAIAdminKey(event.target.value)}
              placeholder={aiAPI.openAIHasKey ? "OpenAI Admin key saved" : "OpenAI Admin key"}
              className="bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none"
            />
            <button
              onClick={async () => {
                await saveSecret("openai-admin-key", openAIAdminKey);
                setOpenAIAdminKey("");
                await aiAPI.refreshKeyStatus();
              }}
              disabled={!openAIAdminKey.trim()}
              className="px-3 py-2 rounded-lg bg-zf-accent text-zf-bg text-xs font-semibold disabled:opacity-40"
            >
              Save Key
            </button>
            <button
              onClick={async () => {
                await saveSecret("openai-admin-key", "");
                await aiAPI.refreshKeyStatus();
              }}
              className="px-3 py-2 rounded-lg bg-zf-bg text-xs"
            >
              Clear
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="text-zf-text-secondary">
              Monthly budget
              <input
                type="number"
                min={1}
                value={aiAPI.openAIMonthlyBudgetUSD}
                onChange={(event) => aiAPI.update({ openAIMonthlyBudgetUSD: Number(event.target.value) })}
                className="mt-1 w-full bg-zf-bg border border-zf-divider rounded-lg px-2 py-1.5 text-white outline-none"
              />
            </label>
            <label className="text-zf-text-secondary">
              Poll interval minutes
              <input
                type="number"
                min={15}
                value={aiAPI.openAIPollIntervalMinutes}
                onChange={(event) => aiAPI.update({ openAIPollIntervalMinutes: Number(event.target.value) })}
                className="mt-1 w-full bg-zf-bg border border-zf-divider rounded-lg px-2 py-1.5 text-white outline-none"
              />
            </label>
          </div>
          <div className="flex items-center justify-between text-xs text-zf-text-secondary">
            <span>
              Today: {aiAPI.openAIUsage.dailyTokens.toLocaleString()} tokens,
              {" "}{aiAPI.openAIUsage.dailyRequests.toLocaleString()} requests
            </span>
            <span>${aiAPI.openAIUsage.monthlyCostUSD.toFixed(2)} month</span>
          </div>
          <button
            onClick={aiAPI.refreshOpenAIUsage}
            disabled={!aiAPI.openAIEnabled || !aiAPI.openAIHasKey}
            className="px-3 py-2 rounded-lg bg-zf-bg text-xs disabled:opacity-40"
          >
            Refresh OpenAI
          </button>
        </div>

        <div className="rounded-lg border border-zf-divider bg-zf-surface-light p-3 space-y-3">
          <SettingsToggle
            label="Anthropic API limits"
            value={aiAPI.anthropicEnabled}
            onChange={(value) => aiAPI.update({ anthropicEnabled: value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
            <input
              type="password"
              value={anthropicAPIKey}
              onChange={(event) => setAnthropicAPIKey(event.target.value)}
              placeholder={aiAPI.anthropicHasKey ? "Anthropic key saved" : "Anthropic API key"}
              className="bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none"
            />
            <button
              onClick={async () => {
                await saveSecret("anthropic-api-key", anthropicAPIKey);
                setAnthropicAPIKey("");
                await aiAPI.refreshKeyStatus();
              }}
              disabled={!anthropicAPIKey.trim()}
              className="px-3 py-2 rounded-lg bg-zf-accent text-zf-bg text-xs font-semibold disabled:opacity-40"
            >
              Save Key
            </button>
            <button
              onClick={async () => {
                await saveSecret("anthropic-api-key", "");
                await aiAPI.refreshKeyStatus();
              }}
              className="px-3 py-2 rounded-lg bg-zf-bg text-xs"
            >
              Clear
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-zf-bg p-2">
              Requests: {aiAPI.anthropicUsage.requestsRemaining.toLocaleString()} / {aiAPI.anthropicUsage.requestsLimit.toLocaleString()}
            </div>
            <div className="rounded-lg bg-zf-bg p-2">
              Tokens: {aiAPI.anthropicUsage.tokensRemaining.toLocaleString()} / {aiAPI.anthropicUsage.tokensLimit.toLocaleString()}
            </div>
          </div>
          <button
            onClick={aiAPI.refreshAnthropicLimits}
            disabled={!aiAPI.anthropicEnabled || !aiAPI.anthropicHasKey}
            className="px-3 py-2 rounded-lg bg-zf-bg text-xs disabled:opacity-40"
          >
            Refresh Anthropic
          </button>
        </div>

        {aiAPI.lastError && (
          <p className="text-xs text-zf-warning">{aiAPI.lastError}</p>
        )}
      </SettingsSection>
    </>
  );
}

function AIRateProviderSettings({
  provider,
  config,
}: {
  provider: AIProviderId;
  config: AIToolConfig;
}) {
  const updateConfig = useAIRateLimitStore((s) => s.updateConfig);
  const updateSlot = useAIRateLimitStore((s) => s.updateSlot);
  const hitLimit = useAIRateLimitStore((s) => s.hitLimit);
  const incrementMessage = useAIRateLimitStore((s) => s.incrementMessage);
  const startSession = useAIRateLimitStore((s) => s.startSession);
  const switchSlot = useAIRateLimitStore((s) => s.switchSlot);
  const resetSlot = useAIRateLimitStore((s) => s.resetSlot);
  const title = provider === "chatgpt" ? "ChatGPT Plus" : "Claude Pro";

  return (
    <div className="rounded-lg border border-zf-divider bg-zf-surface-light p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs text-zf-text-secondary">
            {config.mode === "tracked" ? "Tracked window start" : "Conservative cooldown"}
          </div>
        </div>
        <SettingsToggle
          label=""
          value={config.isEnabled}
          onChange={(value) => updateConfig(provider, { isEnabled: value })}
        />
      </div>

      {config.isEnabled && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={config.mode}
              onChange={(event) =>
                updateConfig(provider, { mode: event.target.value as AIToolConfig["mode"] })
              }
              className="bg-zf-bg text-white text-xs rounded-lg px-3 py-2 outline-none border border-zf-divider"
            >
              <option value="conservative">Conservative</option>
              <option value="tracked">Tracked</option>
            </select>
            <select
              value={config.activeSlotRole}
              onChange={(event) => switchSlot(provider, event.target.value as AISlotRole)}
              className="bg-zf-bg text-white text-xs rounded-lg px-3 py-2 outline-none border border-zf-divider"
            >
              <option value="primary">Primary active</option>
              <option value="backup">Backup active</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <AIRateSlotSettings
              provider={provider}
              role="primary"
              config={config}
              slot={config.primarySlot}
              onUpdate={updateSlot}
              onReset={resetSlot}
            />
            <AIRateSlotSettings
              provider={provider}
              role="backup"
              config={config}
              slot={config.backupSlot}
              onUpdate={updateSlot}
              onReset={resetSlot}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => hitLimit(provider)}
              className="px-3 py-2 rounded-lg bg-zf-accent/20 border border-zf-accent/30 text-zf-accent text-xs font-semibold"
            >
              Hit limit
            </button>
            <button
              onClick={() => incrementMessage(provider)}
              className="px-3 py-2 rounded-lg bg-zf-bg text-xs"
            >
              +1 msg
            </button>
            <button
              onClick={() => startSession(provider)}
              disabled={config.mode !== "tracked"}
              className="px-3 py-2 rounded-lg bg-zf-bg text-xs disabled:opacity-40"
            >
              Session
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <SettingsToggle
              label="Clipboard detection"
              value={config.clipboardDetectionEnabled}
              onChange={(value) => updateConfig(provider, { clipboardDetectionEnabled: value })}
            />
            <SettingsToggle
              label="Message shortcut"
              value={config.enableMessageShortcut}
              onChange={(value) => updateConfig(provider, { enableMessageShortcut: value })}
            />
            <SettingsToggle
              label="Show message counts"
              value={config.showMessageCounts}
              onChange={(value) => updateConfig(provider, { showMessageCounts: value })}
            />
            <SettingsToggle
              label="Notify on reset"
              value={config.notifyOnReset}
              onChange={(value) => updateConfig(provider, { notifyOnReset: value })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zf-text-secondary">Warning threshold</span>
            <input
              type="range"
              min={50}
              max={100}
              step={5}
              value={Math.round(config.messageWarningThreshold * 100)}
              onChange={(event) =>
                updateConfig(provider, {
                  messageWarningThreshold: Number(event.target.value) / 100,
                })
              }
              className="flex-1"
            />
            <span className="text-xs text-zf-text-secondary w-10 text-right">
              {Math.round(config.messageWarningThreshold * 100)}%
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function AIRateSlotSettings({
  provider,
  role,
  config,
  slot,
  onUpdate,
  onReset,
}: {
  provider: AIProviderId;
  role: AISlotRole;
  config: AIToolConfig;
  slot: AIToolSlot;
  onUpdate: (provider: AIProviderId, role: AISlotRole, patch: Partial<AIToolSlot>) => void;
  onReset: (provider: AIProviderId, role: AISlotRole) => void;
}) {
  const end = cooldownEnd(slot, config.mode);
  const status = slotStatus(slot, config.mode);
  const usage = Math.min(100, Math.round((slot.messageCount / Math.max(1, slot.estimatedMessageLimit)) * 100));

  return (
    <div className="rounded-lg border border-zf-divider bg-zf-bg p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold">{role === "primary" ? "Primary" : "Backup"}</div>
        <button
          onClick={() => onReset(provider, role)}
          className="text-[11px] text-zf-text-secondary hover:text-zf-text"
        >
          Reset
        </button>
      </div>
      <input
        value={slot.label}
        onChange={(event) => onUpdate(provider, role, { label: event.target.value })}
        className="w-full bg-zf-surface-light border border-zf-divider rounded-lg px-2 py-1.5 text-xs text-white outline-none"
      />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[11px] text-zf-text-secondary">
          Window
          <input
            type="number"
            min={15}
            value={slot.resetWindowMinutes}
            onChange={(event) =>
              onUpdate(provider, role, { resetWindowMinutes: Number(event.target.value) })
            }
            className="mt-1 w-full bg-zf-surface-light border border-zf-divider rounded-lg px-2 py-1.5 text-xs text-white outline-none"
          />
        </label>
        <label className="text-[11px] text-zf-text-secondary">
          Msg limit
          <input
            type="number"
            min={1}
            value={slot.estimatedMessageLimit}
            onChange={(event) =>
              onUpdate(provider, role, { estimatedMessageLimit: Number(event.target.value) })
            }
            className="mt-1 w-full bg-zf-surface-light border border-zf-divider rounded-lg px-2 py-1.5 text-xs text-white outline-none"
          />
        </label>
      </div>
      <div className="flex items-center justify-between text-[11px] text-zf-text-secondary">
        <span>{status === "ON_COOLDOWN" && end ? `${timeRemaining(end)} left` : status}</span>
        <span>{slot.messageCount}/~{slot.estimatedMessageLimit}</span>
      </div>
      {slot.messageCount > 0 && (
        <div className="h-1.5 rounded-full bg-zf-surface-light overflow-hidden">
          <div className="h-full bg-zf-accent" style={{ width: `${usage}%` }} />
        </div>
      )}
    </div>
  );
}
