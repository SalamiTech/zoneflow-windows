import { useTimerStore } from "../../stores/timerStore";
import { TIMER_PRESETS } from "../../lib/constants";

export function PresetPicker() {
  const applyPreset = useTimerStore((s) => s.applyPreset);
  const state = useTimerStore((s) => s.state);
  const focusDuration = useTimerStore((s) => s.focusDuration);

  const currentPreset = TIMER_PRESETS.find((p) => p.focus === focusDuration);

  return (
    <div>
      <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">
        PRESETS
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {TIMER_PRESETS.map((preset) => {
          const isActive = currentPreset?.name === preset.name;
          return (
            <button
              key={preset.name}
              onClick={() => applyPreset(preset.focus, preset.break, preset.longBreak)}
              disabled={state !== "idle"}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                isActive
                  ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                  : "bg-zf-surface-light text-zf-text-secondary hover:text-white border border-transparent"
              } ${state !== "idle" ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <div>{preset.name}</div>
              <div className="text-[10px] opacity-60 mt-0.5">
                {preset.focus / 60}/{preset.break / 60}/{preset.longBreak / 60}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
