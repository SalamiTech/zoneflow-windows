import { useSettingsStore } from "../../stores/settingsStore";
import { useTimerStore } from "../../stores/timerStore";
import {
  FOCUS_DURATION_OPTIONS,
  BREAK_DURATION_OPTIONS,
  LONG_BREAK_DURATION_OPTIONS,
  AMBIENT_SOUNDS,
  TIMER_PRESETS,
} from "../../lib/constants";
import type { AppSettings } from "../../types";
import { SettingsSection, SettingsSelect, SettingsToggle } from "./SettingsControls";

export function TimerSettings() {
  const { settings, updateSetting } = useSettingsStore();
  const setDurations = useTimerStore((s) => s.setDurations);
  const setSessionsBeforeLongBreak = useTimerStore((s) => s.setSessionsBeforeLongBreak);
  const applyPreset = useTimerStore((s) => s.applyPreset);

  const handleDurationChange = (type: "focus" | "break" | "longBreak", minutes: number) => {
    const seconds = minutes * 60;
    const newSettings = { ...settings };
    if (type === "focus") newSettings.focusDuration = seconds;
    else if (type === "break") newSettings.breakDuration = seconds;
    else newSettings.longBreakDuration = seconds;

    updateSetting(`${type}Duration` as keyof AppSettings, seconds);
    setDurations(
      newSettings.focusDuration,
      newSettings.breakDuration,
      newSettings.longBreakDuration
    );
  };

  return (
    <>
      <SettingsSection title="PRESETS">
        <div className="grid grid-cols-2 gap-2">
          {TIMER_PRESETS.map((preset) => (
            <button
              key={preset.name}
              onClick={() => applyPreset(preset.focus, preset.break, preset.longBreak)}
              className="bg-zf-surface-light rounded-lg px-3 py-2 text-left hover:bg-zf-surface transition-colors"
            >
              <div className="text-sm font-medium">{preset.name}</div>
              <div className="text-xs text-zf-text-secondary">
                {preset.focus / 60} / {preset.break / 60} / {preset.longBreak / 60} min
              </div>
            </button>
          ))}
        </div>
      </SettingsSection>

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
              {AMBIENT_SOUNDS.map((sound) => (
                <button
                  key={sound.id}
                  onClick={() => updateSetting("ambientSound", sound.id)}
                  className={`p-2 rounded-lg text-center text-xs transition-colors ${
                    settings.ambientSound === sound.id
                      ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                      : "bg-zf-surface-light text-zf-text-secondary border border-transparent"
                  }`}
                >
                  <div className="text-lg mb-0.5">{sound.icon}</div>
                  {sound.name}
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
    </>
  );
}
