import { Sidebar } from "./Sidebar";
import { QuickCapture } from "../ideas/QuickCapture";
import { useAppStore } from "../../stores/appStore";
import { TimerView } from "../timer/TimerView";
import { TasksView } from "../tasks/TasksView";
import { IdeasView } from "../ideas/IdeasView";
import { StatsView } from "../stats/StatsView";
import { FocusScoreView } from "../focus-score/FocusScoreView";
import { BadgesView } from "../focus-score/BadgesView";
import { RoomsView } from "../rooms/RoomsView";
import { SettingsView } from "../settings/SettingsView";

const views = {
  timer: TimerView,
  tasks: TasksView,
  ideas: IdeasView,
  stats: StatsView,
  focusScore: FocusScoreView,
  badges: BadgesView,
  rooms: RoomsView,
  settings: SettingsView,
};

export function AppLayout() {
  const activeTab = useAppStore((s) => s.activeTab);
  const quickCaptureOpen = useAppStore((s) => s.quickCaptureOpen);

  const ActiveView = views[activeTab];

  return (
    <div className="flex h-full w-full bg-zf-bg">
      <Sidebar />
      <main className="flex-1 overflow-hidden">
        <ActiveView />
      </main>
      {quickCaptureOpen && <QuickCapture />}
    </div>
  );
}
