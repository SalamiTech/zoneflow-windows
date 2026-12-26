import { useSettingsStore } from "../../stores/settingsStore";
import { useFocusShieldStore } from "../../stores/focusShieldStore";
import { SettingsSection, SettingsToggle } from "./SettingsControls";

export function ShieldSettings() {
  const { settings, updateSetting } = useSettingsStore();
  const avgShieldScore = useFocusShieldStore((s) => s.avgScore());
  const totalShieldDistractions = useFocusShieldStore((s) => s.totalDistractions());
  const topShieldApps = useFocusShieldStore((s) => s.topDistractingApps());

  return (
    <>
      <SettingsSection title="FOCUS SHIELD">
        <SettingsToggle
          label="Enable Focus Shield"
          value={settings.focusShieldEnabled}
          onChange={(v) => updateSetting("focusShieldEnabled", v)}
        />
        <SettingsToggle
          label="Track Distractions"
          value={settings.shieldDistractionTracking}
          onChange={(v) => updateSetting("shieldDistractionTracking", v)}
        />
        <SettingsToggle
          label="Break Enforcement"
          value={settings.shieldBreakEnforcement}
          onChange={(v) => updateSetting("shieldBreakEnforcement", v)}
        />
        <SettingsToggle
          label="Focus Gate Overlay"
          value={settings.shieldFocusGate}
          onChange={(v) => updateSetting("shieldFocusGate", v)}
        />
        <SettingsToggle
          label="Strict Shield Mode"
          value={settings.shieldStrictMode}
          onChange={(v) => updateSetting("shieldStrictMode", v)}
        />
      </SettingsSection>

      <SettingsSection title="SHIELD STATS">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg bg-zf-surface-light p-3">
            <div className="text-[10px] text-zf-text-secondary mb-1">Avg Score</div>
            <div className="text-lg font-bold font-mono text-zf-accent">{avgShieldScore}</div>
          </div>
          <div className="rounded-lg bg-zf-surface-light p-3">
            <div className="text-[10px] text-zf-text-secondary mb-1">Distractions</div>
            <div className="text-lg font-bold font-mono text-zf-warning">{totalShieldDistractions}</div>
          </div>
          <div className="rounded-lg bg-zf-surface-light p-3">
            <div className="text-[10px] text-zf-text-secondary mb-1">Top App</div>
            <div className="text-sm font-semibold truncate">{topShieldApps[0]?.name ?? "None"}</div>
          </div>
        </div>
        <div className="rounded-lg border border-zf-divider p-3 bg-zf-surface-light/40">
          <div className="text-[10px] text-zf-text-secondary mb-1">Tips</div>
          <p className="text-xs text-zf-text-secondary">
            {totalShieldDistractions > 8
              ? "Distractions are high this week. Try shorter focus blocks and stricter gate settings."
              : "Focus Shield is stable. Keep your current rhythm and review top distracting apps weekly."}
          </p>
        </div>
      </SettingsSection>
    </>
  );
}
