import { useEffect, useMemo } from "react";
import { useTimerStore } from "../../stores/timerStore";
import { useStatsStore } from "../../stores/statsStore";
import { useTaskStore } from "../../stores/taskStore";
import { useAppStore } from "../../stores/appStore";
import { useAuthStore } from "../../stores/authStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAlertStore } from "../../stores/alertStore";
import { useFocusShieldStore } from "../../stores/focusShieldStore";
import { TimerRing } from "./TimerRing";
import { PresetPicker } from "./PresetPicker";
import { SpotifyWidget } from "../integrations/SpotifyWidget";
import { modeColor, modeLabel } from "../../lib/theme";
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Lightbulb,
  Flame,
  Clock3,
  CheckCircle2,
  TrendingUp,
  BellRing,
  Shield,
  Volume2,
  VolumeX,
} from "lucide-react";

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
  const tasks = useTaskStore((s) => s.tasks);
  const fetchTasks = useTaskStore((s) => s.fetchTasks);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const user = useAuthStore((s) => s.user);
  const settings = useSettingsStore((s) => s.settings);
  const updateSetting = useSettingsStore((s) => s.updateSetting);
  const liveAlerts = useAlertStore((s) => s.getLiveAlerts());
  const upcomingAlerts = useAlertStore((s) => s.getUpcomingAlerts());
  const openBreakGate = useFocusShieldStore((s) => s.openBreakGate);

  const color = modeColor(mode);
  const label = modeLabel(mode);

  useEffect(() => {
    if (user) fetchTasks();
  }, [user, fetchTasks]);

  const upNextTasks = useMemo(
    () => tasks.filter((task) => !task.is_done).slice(0, 3),
    [tasks]
  );

  const alerts = useMemo(() => {
    const timerAlerts: { label: string; live: boolean }[] = [];
    if (mode === "focus" && consecutiveSessions === sessionsBeforeLongBreak - 1) {
      timerAlerts.push({ label: "Next cycle triggers long break", live: false });
    }
    return [
      ...liveAlerts.map((alert) => ({ label: alert.title, live: true })),
      ...upcomingAlerts
        .slice(0, 2)
        .map((alert) => ({
          label: `${alert.title} at ${`${alert.startHour}`.padStart(2, "0")}:${`${alert.startMinute}`.padStart(2, "0")}`,
          live: false,
        })),
      ...timerAlerts,
    ].slice(0, 4);
  }, [liveAlerts, upcomingAlerts, mode, consecutiveSessions, sessionsBeforeLongBreak]);

  const statusMessage =
    state === "running"
      ? mode === "focus"
        ? "Deep focus session running"
        : "Break in progress"
      : state === "paused"
        ? "Paused - press play to resume"
        : "Ready when you are";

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
    if (
      settings.focusShieldEnabled &&
      settings.shieldBreakEnforcement &&
      state === "running" &&
      mode !== "focus"
    ) {
      openBreakGate(timeRemaining);
      return;
    }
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
          className="px-4 py-1.5 rounded-full border text-[10px] font-bold tracking-[0.25em] font-mono uppercase"
          style={{
            color,
            backgroundColor: `${color}1A`,
            borderColor: `${color}4D`,
          }}
        >
          {label}
        </div>

        {/* Timer ring */}
        <TimerRing progress={progress()} mode={mode} size={155} strokeWidth={8}>
          <div className="flex flex-col items-center">
            <span
              className="text-[48px] leading-none font-light font-mono tabular-nums"
              style={{ color }}
            >
              {displayTime()}
            </span>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-zf-text-secondary">
              <Flame size={13} className="text-zf-orange" />
              <span className="font-medium font-mono">Session {sessionCount + 1}</span>
            </div>
          </div>
        </TimerRing>

        {consecutiveSessions >= 2 && (
          <div
            className="px-3 py-1 rounded-full text-[10px] font-bold tracking-wider text-[#2D2000]"
            style={{
              background:
                "linear-gradient(135deg, #FFD76A 0%, #F6B24A 45%, #E18A2E 100%)",
            }}
          >
            {consecutiveSessions}x+
          </div>
        )}

        {state === "running" && mode === "focus" && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zf-surface-light border border-zf-divider animate-pulse">
            <Shield size={12} className="text-zf-accent" />
            <span className="text-[10px] font-semibold tracking-widest text-zf-accent">
              FOCUS SHIELD
            </span>
          </div>
        )}

        {/* Session dots */}
        <div className="flex gap-2">{dots}</div>

        {/* Controls */}
        <div className="flex items-center gap-4">
          <button
            onClick={handleReset}
            className="w-[54px] h-[54px] rounded-full text-zf-text-secondary hover:text-white transition-colors flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, #1E2430 0%, #141923 100%)",
            }}
            title="Reset"
          >
            <RotateCcw size={20} />
          </button>

          <button
            onClick={state === "running" ? handlePause : handleStart}
            className="w-[54px] h-[54px] rounded-full transition-colors flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, ${color} 0%, ${color}CC 100%)`,
              color: "#07090F",
            }}
          >
            {state === "running" ? <Pause size={24} /> : <Play size={24} />}
          </button>

          <button
            onClick={handleSkip}
            className="w-[54px] h-[54px] rounded-full text-zf-text-secondary hover:text-white transition-colors flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, #1E2430 0%, #141923 100%)",
            }}
            title="Skip"
          >
            <SkipForward size={20} />
          </button>
        </div>

        <p className="text-[10px] tracking-wide text-zf-text-secondary">{statusMessage}</p>

        {/* Toolbar row */}
        <div className="flex items-center gap-2">
          {state === "running" && mode === "focus" && (
            <button
              onClick={() => setQuickCaptureOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-zf-text-secondary hover:text-white hover:bg-zf-surface-light transition-colors"
            >
              <Lightbulb size={16} />
              Quick Capture
            </button>
          )}
          <button
            onClick={() => updateSetting("ambientSoundEnabled", !settings.ambientSoundEnabled)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${
              settings.ambientSoundEnabled
                ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                : "text-zf-text-secondary hover:text-white hover:bg-zf-surface-light"
            }`}
            title="Toggle Soundscape"
          >
            {settings.ambientSoundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            Soundscape
          </button>
        </div>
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
            <StatCard
              icon={<Flame size={14} className="text-zf-orange" />}
              label="Sessions"
              value={sessionCount.toString()}
              color={color}
            />
            <StatCard
              icon={<Clock3 size={14} className="text-zf-break" />}
              label="Focus"
              value={`${Math.floor((sessionCount * focusDuration) / 60)}m`}
              color={color}
            />
            <StatCard
              icon={<CheckCircle2 size={14} className="text-zf-accent" />}
              label="Tasks Done"
              value={completedToday().toString()}
              color={color}
            />
            <StatCard
              icon={<TrendingUp size={14} className="text-zf-warning" />}
              label="Streak"
              value={`${consecutiveSessions}/${sessionsBeforeLongBreak}`}
              color={color}
            />
          </div>
        </div>

        {/* Alerts */}
        <div>
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">
            ALERTS
          </h3>
          {alerts.length === 0 ? (
            <div className="text-xs text-zf-text-secondary bg-zf-surface-light rounded-lg px-3 py-2">
              No active alerts
            </div>
          ) : (
            <div className="space-y-2">
              {alerts.map((alert) => (
                <div key={alert.label} className="flex items-center gap-2 text-xs bg-zf-surface-light rounded-lg px-3 py-2">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${alert.live ? "bg-zf-break animate-pulse" : "bg-zf-warning"}`}
                  />
                  <BellRing size={12} className="text-zf-text-secondary" />
                  <span>{alert.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Up next tasks */}
        <div>
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">
            UP NEXT
          </h3>
          {upNextTasks.length === 0 ? (
            <div className="text-xs text-zf-text-secondary bg-zf-surface-light rounded-lg px-3 py-2">
              No queued tasks
            </div>
          ) : (
            <div className="space-y-2">
              {upNextTasks.map((task) => (
                <div key={task.id} className="flex items-start gap-2 text-xs bg-zf-surface-light rounded-lg px-3 py-2">
                  <span className="w-3 h-3 rounded-full border border-zf-text-secondary/40 mt-0.5" />
                  <span className="line-clamp-2">{task.text}</span>
                </div>
              ))}
            </div>
          )}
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

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-zf-surface-light rounded-lg p-3">
      <div className="flex items-center justify-between mb-1">
        <div className="text-[10px] text-zf-text-secondary">{label}</div>
        {icon}
      </div>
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
