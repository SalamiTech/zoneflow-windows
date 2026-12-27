import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTaskStore } from "../../stores/taskStore";
import {
  loadTraySnapshot,
  TRAY_ADD_TASK_PREFIX,
  type TrayMenuPayload,
} from "../../services/tray";
import { TimerRing } from "../timer/TimerRing";
import type { TimerMode } from "../../types";
import { Play, Pause, RotateCcw, SkipForward, Plus, X } from "lucide-react";

function defaultSnapshot(): TrayMenuPayload {
  return {
    greeting: "Welcome",
    dateLabel: "",
    timerLabel: "Timer idle",
    timerRunning: false,
    timerMode: "focus",
    timerDisplay: "00:00",
    timerProgress: 0,
    taskLines: [],
    remainingTaskCount: 0,
    sessions: 0,
    focusMinutes: 0,
    tasksDone: 0,
    alertLines: [],
  };
}

export function TrayPopoverWindow() {
  const [snapshot, setSnapshot] = useState<TrayMenuPayload>(() => loadTraySnapshot() ?? defaultSnapshot());
  const [taskText, setTaskText] = useState("");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const workspaces = useTaskStore((s) => s.workspaces);
  const reloadFromStorage = useTaskStore((s) => s.reloadFromStorage);

  // The main window owns task data; re-read its persisted workspaces when shown.
  useEffect(() => {
    window.addEventListener("focus", reloadFromStorage);
    return () => window.removeEventListener("focus", reloadFromStorage);
  }, [reloadFromStorage]);

  useEffect(() => {
    const refresh = () => {
      setSnapshot(loadTraySnapshot() ?? defaultSnapshot());
    };
    refresh();
    const id = setInterval(refresh, 2000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        invoke("close_tray_popover");
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, []);

  const visibleTasks = useMemo(() => snapshot.taskLines.slice(0, 5), [snapshot.taskLines]);
  const visibleAlerts = useMemo(
    () => snapshot.alertLines.filter((line) => line.trim().length > 0).slice(0, 4),
    [snapshot.alertLines]
  );
  const timerMode: TimerMode =
    snapshot.timerMode === "break" || snapshot.timerMode === "longBreak"
      ? snapshot.timerMode
      : "focus";
  const ringProgress = Math.max(0, Math.min(1, snapshot.timerProgress));

  const triggerAction = (action: string) => invoke("emit_tray_action", { action });

  const submitQuickTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    await invoke("emit_tray_action", {
      action: TRAY_ADD_TASK_PREFIX + JSON.stringify({ text: taskText.trim(), workspaceId }),
    });
    setTaskText("");
  };

  return (
    <div className="h-full bg-zf-bg text-zf-text p-3">
      <div className="h-full rounded-2xl border border-zf-divider bg-zf-surface overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-zf-divider bg-zf-surface-light">
          <div className="text-sm font-semibold">{snapshot.greeting}</div>
          <div className="text-xs text-zf-text-secondary">{snapshot.dateLabel}</div>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          <section className="rounded-xl bg-zf-surface-light p-3">
            <div className="text-xs text-zf-text-secondary mb-1">Timer</div>
            <div className="flex flex-col items-center mb-3">
              <div className="px-2.5 py-1 rounded-full text-[10px] font-bold tracking-[0.22em] uppercase border border-zf-divider bg-zf-bg text-zf-text-secondary mb-2">
                {timerMode === "focus"
                  ? "FOCUS"
                  : timerMode === "break"
                    ? "BREAK"
                    : "LONG BREAK"}
              </div>
              <TimerRing progress={ringProgress} mode={timerMode} size={108} strokeWidth={7}>
                <div className="text-2xl font-light font-mono tabular-nums">
                  {snapshot.timerDisplay}
                </div>
              </TimerRing>
              <div className="text-[10px] text-zf-text-secondary mt-2">{snapshot.timerLabel}</div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <button
                onClick={() => triggerAction("start_pause")}
                className="py-2 rounded-lg bg-zf-accent text-zf-bg flex items-center justify-center"
                title="Start/Pause"
              >
                {snapshot.timerRunning ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <button
                onClick={() => triggerAction("reset")}
                className="py-2 rounded-lg border border-zf-divider text-zf-text-secondary flex items-center justify-center"
                title="Reset"
              >
                <RotateCcw size={14} />
              </button>
              <button
                onClick={() => triggerAction("skip")}
                className="py-2 rounded-lg border border-zf-divider text-zf-text-secondary flex items-center justify-center"
                title="Skip"
              >
                <SkipForward size={14} />
              </button>
              <button
                onClick={() => invoke("close_tray_popover")}
                className="py-2 rounded-lg border border-zf-divider text-zf-text-secondary flex items-center justify-center"
                title="Close"
              >
                <X size={14} />
              </button>
            </div>
          </section>

          <section className="rounded-xl bg-zf-surface-light p-3">
            <div className="text-xs text-zf-text-secondary mb-2">Quick Task</div>
            <form onSubmit={submitQuickTask} className="space-y-2">
              <select
                value={workspaceId ?? ""}
                onChange={(e) => setWorkspaceId(e.target.value || null)}
                className="w-full bg-zf-bg border border-zf-divider rounded-lg px-2 py-2 text-xs text-white"
              >
                <option value="">No Workspace</option>
                {workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  value={taskText}
                  onChange={(e) => setTaskText(e.target.value)}
                  placeholder="Add a task..."
                  className="flex-1 bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-zf-accent/50"
                />
                <button
                  type="submit"
                  className="w-9 rounded-lg bg-zf-accent text-zf-bg flex items-center justify-center"
                >
                  <Plus size={14} />
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-xl bg-zf-surface-light p-3">
            <div className="text-xs text-zf-text-secondary mb-2">Today's Tasks</div>
            <div className="space-y-1">
              {visibleTasks.length === 0 ? (
                <p className="text-xs text-zf-text-secondary">No pending tasks</p>
              ) : (
                visibleTasks.map((line) => (
                  <div key={line} className="text-xs truncate">
                    • {line}
                  </div>
                ))
              )}
              {snapshot.remainingTaskCount > 0 && (
                <div className="text-[10px] text-zf-text-secondary">
                  +{snapshot.remainingTaskCount} more
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl bg-zf-surface-light p-3">
            <div className="text-xs text-zf-text-secondary mb-2">Stats</div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Metric label="Sessions" value={`${snapshot.sessions}`} />
              <Metric label="Focus" value={`${snapshot.focusMinutes}m`} />
              <Metric label="Done" value={`${snapshot.tasksDone}`} />
            </div>
          </section>

          <section className="rounded-xl bg-zf-surface-light p-3">
            <div className="text-xs text-zf-text-secondary mb-2">Alerts</div>
            {visibleAlerts.length === 0 ? (
              <p className="text-xs text-zf-text-secondary">No alerts</p>
            ) : (
              <div className="space-y-1">
                {visibleAlerts.map((line) => (
                  <div key={line} className="text-xs truncate">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="p-3 border-t border-zf-divider grid grid-cols-2 gap-2">
          <button
            onClick={() => invoke("open_main_window")}
            className="py-2 rounded-lg bg-zf-accent text-zf-bg text-xs font-semibold"
          >
            Open App
          </button>
          <button
            onClick={() => invoke("quit_app")}
            className="py-2 rounded-lg border border-zf-divider text-xs text-zf-text-secondary"
          >
            Quit
          </button>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-zf-bg border border-zf-divider py-2 px-1">
      <div className="text-[10px] text-zf-text-secondary">{label}</div>
      <div className="text-xs font-semibold">{value}</div>
    </div>
  );
}
