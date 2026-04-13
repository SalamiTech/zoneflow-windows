import { useTimerStore } from "../../stores/timerStore";
import { useStatsStore } from "../../stores/statsStore";
import { useTaskStore } from "../../stores/taskStore";
import { useAppStore } from "../../stores/appStore";
import { TimerRing } from "./TimerRing";
import { PresetPicker } from "./PresetPicker";
import { SpotifyWidget } from "../integrations/SpotifyWidget";
import { modeColor, modeLabel } from "../../lib/theme";
import { Play, Pause, RotateCcw, SkipForward, Lightbulb } from "lucide-react";

export function TimerView() {
  const {
    state,
    mode,
    timeRemaining,
    totalDuration,
    sessionCount,
    consecutiveSessions,
    sessionsBeforeLongBreak,
    focusDuration,
    start,
    pause,
    resume,
    reset,
    skip,
    displayTime,
    progress,
  } = useTimerStore();

  const recordSession = useStatsStore((s) => s.recordSession);
  const completedToday = useTaskStore((s) => s.completedTasksToday);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);

  const color = modeColor(mode);
  const label = modeLabel(mode);

  const handleStart = () => {
    if (state === "idle") {
      start();
    } else if (state === "paused") {
      resume();
    }
  };

  const handlePause = () => {
    pause();
  };

  const handleReset = () => {
    // If we were in a focus session that was running, record the partial session
    if (mode === "focus" && state !== "idle") {
      const elapsed = totalDuration - timeRemaining;
      if (elapsed >= 60) {
        recordSession("focus", elapsed);
      }
    }
    reset();
  };

  const handleSkip = () => {
    if (mode === "focus" && state !== "idle") {
      const elapsed = totalDuration - timeRemaining;
      if (elapsed >= 60) {
        recordSession("focus", elapsed);
      }
    }
    skip();
  };

  // Session dots
  const dots = Array.from({ length: sessionsBeforeLongBreak }, (_, i) => (
    <div
      key={i}
      className="w-2 h-2 rounded-full transition-colors"
      style={{
        backgroundColor: i < consecutiveSessions ? color : "rgba(255, 255, 255, 0.1)",
      }}
    />
  ));

  return (
    <div className="flex h-full">
      {/* Main timer area */}
      <div className="flex-1 flex flex-col items-center justify-center gap-6">
        {/* Mode label */}
        <div
          className="text-[10px] font-bold tracking-[0.3em] font-mono uppercase"
          style={{ color }}
        >
          {label}
        </div>

        {/* Timer ring */}
        <TimerRing progress={progress()} mode={mode} size={200} strokeWidth={10}>
          <div className="flex flex-col items-center">
            <span
              className="text-5xl font-light font-mono tabular-nums"
              style={{ color }}
            >
              {displayTime()}
            </span>
            <span className="text-xs text-zf-text-secondary mt-1">
              Session #{sessionCount + 1}
            </span>
          </div>
        </TimerRing>

        {/* Session dots */}
        <div className="flex gap-2">{dots}</div>

        {/* Controls */}
        <div className="flex items-center gap-4">
          <button
            onClick={handleReset}
            className="p-3 rounded-full text-zf-text-secondary hover:text-white hover:bg-zf-surface-light transition-colors"
            title="Reset"
          >
            <RotateCcw size={20} />
          </button>

          <button
            onClick={state === "running" ? handlePause : handleStart}
            className="p-4 rounded-full transition-colors"
            style={{ backgroundColor: color, color: "#07090F" }}
          >
            {state === "running" ? <Pause size={24} /> : <Play size={24} />}
          </button>

          <button
            onClick={handleSkip}
            className="p-3 rounded-full text-zf-text-secondary hover:text-white hover:bg-zf-surface-light transition-colors"
            title="Skip"
          >
            <SkipForward size={20} />
          </button>
        </div>

        {/* Quick capture button (during focus) */}
        {state === "running" && mode === "focus" && (
          <button
            onClick={() => setQuickCaptureOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-zf-text-secondary hover:text-white hover:bg-zf-surface-light transition-colors"
          >
            <Lightbulb size={16} />
            Quick Capture
          </button>
        )}
      </div>

      {/* Info panel */}
      <div className="w-[260px] bg-zf-surface border-l border-zf-divider p-6 flex flex-col gap-6 overflow-y-auto">
        {/* Preset picker */}
        <PresetPicker />

        {/* Today's stats */}
        <div>
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">
            TODAY
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Sessions" value={sessionCount.toString()} color={color} />
            <StatCard
              label="Focus"
              value={`${Math.floor((sessionCount * focusDuration) / 60)}m`}
              color={color}
            />
            <StatCard
              label="Tasks Done"
              value={completedToday().toString()}
              color={color}
            />
            <StatCard
              label="Streak"
              value={`${consecutiveSessions}/${sessionsBeforeLongBreak}`}
              color={color}
            />
          </div>
        </div>

        {/* Duration info */}
        <div>
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">
            DURATIONS
          </h3>
          <div className="space-y-2 text-sm">
            <DurationRow label="Focus" minutes={Math.floor(focusDuration / 60)} color="#4F8CFF" />
            <DurationRow
              label="Break"
              minutes={Math.floor(useTimerStore.getState().breakDuration / 60)}
              color="#40FFB0"
            />
            <DurationRow
              label="Long Break"
              minutes={Math.floor(useTimerStore.getState().longBreakDuration / 60)}
              color="#C77DFF"
            />
          </div>
        </div>

        {/* Spotify */}
        <SpotifyWidget />
      </div>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-zf-surface-light rounded-lg p-3">
      <div className="text-[10px] text-zf-text-secondary mb-1">{label}</div>
      <div className="text-lg font-bold font-mono" style={{ color }}>
        {value}
      </div>
    </div>
  );
}

function DurationRow({ label, minutes, color }: { label: string; minutes: number; color: string }) {
  return (
    <div className="flex items-center justify-between text-zf-text-secondary">
      <span className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        {label}
      </span>
      <span className="font-mono text-white">{minutes}m</span>
    </div>
  );
}
