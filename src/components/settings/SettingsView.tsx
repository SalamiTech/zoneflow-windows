import { useSettingsStore } from "../../stores/settingsStore";
import { useTimerStore } from "../../stores/timerStore";
import { useAuthStore } from "../../stores/authStore";
import { FOCUS_DURATION_OPTIONS, BREAK_DURATION_OPTIONS, LONG_BREAK_DURATION_OPTIONS, AMBIENT_SOUNDS } from "../../lib/constants";
import { LogOut, User } from "lucide-react";
import { useState } from "react";
import { AuthView } from "../auth/AuthView";

export function SettingsView() {
  const { settings, updateSetting } = useSettingsStore();
  const setDurations = useTimerStore((s) => s.setDurations);
  const setSessionsBeforeLongBreak = useTimerStore((s) => s.setSessionsBeforeLongBreak);
  const { user, profile, signOut } = useAuthStore();
  const [showAuth, setShowAuth] = useState(false);

  const handleDurationChange = (type: "focus" | "break" | "longBreak", minutes: number) => {
    const seconds = minutes * 60;
    const newSettings = { ...settings };
    if (type === "focus") newSettings.focusDuration = seconds;
    else if (type === "break") newSettings.breakDuration = seconds;
    else newSettings.longBreakDuration = seconds;

    updateSetting(`${type}Duration` as keyof typeof settings, seconds);
    setDurations(newSettings.focusDuration, newSettings.breakDuration, newSettings.longBreakDuration);
  };

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-xl mx-auto">
        <h1 className="text-xl font-bold mb-6">Settings</h1>

        {/* Account */}
        <SettingsSection title="ACCOUNT">
          {user ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-zf-surface-light flex items-center justify-center">
                  <User size={18} className="text-zf-text-secondary" />
                </div>
                <div>
                  <div className="text-sm font-medium">{profile?.display_name || "User"}</div>
                  <div className="text-xs text-zf-text-secondary">{user.email}</div>
                </div>
              </div>
              <button
                onClick={signOut}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-zf-danger hover:bg-zf-surface-light"
              >
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowAuth(true)}
              className="w-full py-2.5 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium"
            >
              Sign In / Create Account
            </button>
          )}
        </SettingsSection>

        {/* Timer */}
        <SettingsSection title="TIMER">
          <SettingsSelect
            label="Focus Duration"
            value={settings.focusDuration / 60}
            options={FOCUS_DURATION_OPTIONS}
            onChange={(v) => handleDurationChange("focus", v)}
            suffix="min"
          />
          <SettingsSelect
            label="Break Duration"
            value={settings.breakDuration / 60}
            options={BREAK_DURATION_OPTIONS}
            onChange={(v) => handleDurationChange("break", v)}
            suffix="min"
          />
          <SettingsSelect
            label="Long Break Duration"
            value={settings.longBreakDuration / 60}
            options={LONG_BREAK_DURATION_OPTIONS}
            onChange={(v) => handleDurationChange("longBreak", v)}
            suffix="min"
          />
          <SettingsSelect
            label="Sessions Before Long Break"
            value={settings.sessionsBeforeLongBreak}
            options={[2, 3, 4, 5, 6, 7, 8]}
            onChange={(v) => {
              updateSetting("sessionsBeforeLongBreak", v);
              setSessionsBeforeLongBreak(v);
            }}
          />
          <SettingsToggle
            label="Auto-start Break"
            value={settings.autoStartBreak}
            onChange={(v) => updateSetting("autoStartBreak", v)}
          />
          <SettingsToggle
            label="Auto-start Focus"
            value={settings.autoStartFocus}
            onChange={(v) => updateSetting("autoStartFocus", v)}
          />
        </SettingsSection>

        {/* Sound */}
        <SettingsSection title="SOUND">
          <SettingsToggle
            label="Sound Effects"
            value={settings.soundEnabled}
            onChange={(v) => updateSetting("soundEnabled", v)}
          />
          <SettingsToggle
            label="Ambient Sound"
            value={settings.ambientSoundEnabled}
            onChange={(v) => updateSetting("ambientSoundEnabled", v)}
          />
          {settings.ambientSoundEnabled && (
            <>
              <div className="grid grid-cols-4 gap-2 mt-2">
                {AMBIENT_SOUNDS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => updateSetting("ambientSound", s.id)}
                    className={`p-2 rounded-lg text-center text-xs transition-colors ${
                      settings.ambientSound === s.id
                        ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                        : "bg-zf-surface-light text-zf-text-secondary border border-transparent"
                    }`}
                  >
                    <div className="text-lg mb-0.5">{s.icon}</div>
                    {s.name}
                  </button>
                ))}
              </div>
              <div className="mt-3">
                <label className="text-xs text-zf-text-secondary mb-1 block">Volume</label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.ambientVolume}
                  onChange={(e) => updateSetting("ambientVolume", parseFloat(e.target.value))}
                  className="w-full accent-zf-accent"
                />
              </div>
            </>
          )}
        </SettingsSection>

        {/* Integrations */}
        <SettingsSection title="INTEGRATIONS">
          <SettingsToggle
            label="Spotify"
            value={settings.spotifyEnabled}
            onChange={(v) => updateSetting("spotifyEnabled", v)}
          />
          <SettingsToggle
            label="Discord Rich Presence"
            value={settings.discordEnabled}
            onChange={(v) => updateSetting("discordEnabled", v)}
          />
          <SettingsInput
            label="Notion API Token"
            value={settings.notionToken}
            onChange={(v) => updateSetting("notionToken", v)}
            placeholder="secret_..."
            type="password"
          />
          <SettingsInput
            label="GitHub Token"
            value={settings.githubToken}
            onChange={(v) => updateSetting("githubToken", v)}
            placeholder="ghp_..."
            type="password"
          />
          <SettingsInput
            label="Linear API Key"
            value={settings.linearToken}
            onChange={(v) => updateSetting("linearToken", v)}
            placeholder="lin_api_..."
            type="password"
          />
        </SettingsSection>

        {/* System */}
        <SettingsSection title="SYSTEM">
          <SettingsToggle
            label="Show in System Tray"
            value={settings.showSystemTray}
            onChange={(v) => updateSetting("showSystemTray", v)}
          />
          <SettingsToggle
            label="Start on Login"
            value={settings.autoStartOnLogin}
            onChange={(v) => updateSetting("autoStartOnLogin", v)}
          />
        </SettingsSection>

        {/* Version */}
        <div className="text-center text-xs text-zf-text-secondary py-8">
          ZoneFlow for Windows v1.0.0
        </div>

        {showAuth && <AuthView onClose={() => setShowAuth(false)} />}
      </div>
    </div>
  );
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">{title}</h3>
      <div className="bg-zf-surface rounded-xl p-4 space-y-4">{children}</div>
    </div>
  );
}

function SettingsToggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      <button
        onClick={() => onChange(!value)}
        className={`w-10 h-5 rounded-full transition-colors relative ${value ? "bg-zf-accent" : "bg-zf-surface-light"}`}
      >
        <div
          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${value ? "translate-x-5" : "translate-x-0.5"}`}
        />
      </button>
    </div>
  );
}

function SettingsSelect({ label, value, options, onChange, suffix }: { label: string; value: number; options: number[]; onChange: (v: number) => void; suffix?: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="bg-zf-surface-light text-white text-sm rounded-lg px-3 py-1.5 outline-none border border-zf-divider"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}{suffix ? ` ${suffix}` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}

function SettingsInput({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div>
      <label className="text-sm mb-1.5 block">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-zf-accent/50"
      />
    </div>
  );
}
