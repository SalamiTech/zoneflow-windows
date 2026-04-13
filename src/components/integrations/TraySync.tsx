import { useEffect } from "react";
import { format } from "date-fns";
import { useTimerStore } from "../../stores/timerStore";
import { useTaskStore } from "../../stores/taskStore";
import { useAlertStore } from "../../stores/alertStore";
import { modeLabel } from "../../lib/theme";
import { saveTraySnapshot, updateTrayMenu } from "../../services/tray";

function buildGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function TraySyncEngine() {
  const timer = useTimerStore((s) => ({
    mode: s.mode,
    state: s.state,
    display: s.displayTime(),
    progress: s.progress(),
    sessionCount: s.sessionCount,
    focusDuration: s.focusDuration,
  }));
  const tasks = useTaskStore((s) => s.tasks);
  const completedToday = useTaskStore((s) => s.completedTasksToday);
  const liveAlerts = useAlertStore((s) => s.getLiveAlerts());
  const upcomingAlerts = useAlertStore((s) => s.getUpcomingAlerts());

  useEffect(() => {
    const push = () => {
      const now = new Date();
      const activeTasks = tasks.filter((task) => !task.is_done);
      const taskLines = activeTasks.slice(0, 5).map((task) => task.text);
      const remainingTaskCount = Math.max(0, activeTasks.length - taskLines.length);
      const alertLines = [
        ...liveAlerts.slice(0, 2).map((alert) => `LIVE: ${alert.title}`),
        ...upcomingAlerts
          .slice(0, 2)
          .map(
            (alert) =>
              `UP NEXT: ${alert.title} (${`${alert.startHour}`.padStart(2, "0")}:${`${alert.startMinute}`.padStart(2, "0")})`
          ),
      ].slice(0, 4);

      const payload = {
        greeting: buildGreeting(now),
        dateLabel: format(now, "EEE, MMM d"),
        timerLabel:
          timer.state === "running"
            ? `${modeLabel(timer.mode)} ${timer.display}`
            : "Timer idle",
        timerRunning: timer.state === "running",
        timerMode: timer.mode,
        timerDisplay: timer.display,
        timerProgress: timer.state === "running" ? timer.progress : 0,
        taskLines,
        remainingTaskCount,
        sessions: timer.sessionCount,
        focusMinutes: Math.floor((timer.sessionCount * timer.focusDuration) / 60),
        tasksDone: completedToday(),
        alertLines,
      };
      saveTraySnapshot(payload);
      updateTrayMenu(payload);
    };

    push();
    const interval = setInterval(push, 5000);
    return () => clearInterval(interval);
  }, [timer, tasks, completedToday, liveAlerts, upcomingAlerts]);

  return null;
}
