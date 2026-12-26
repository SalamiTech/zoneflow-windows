import { lazy, Suspense } from "react";
import { Sidebar } from "./Sidebar";
import { QuickCapture } from "../ideas/QuickCapture";
import { useAppStore } from "../../stores/appStore";
import { TimerView } from "../timer/TimerView";
import { TasksView } from "../tasks/TasksView";
import { IdeasView } from "../ideas/IdeasView";
import { FocusScoreView } from "../focus-score/FocusScoreView";
import { BadgesView } from "../focus-score/BadgesView";

const StatsView = lazy(() => import("../stats/StatsView").then((m) => ({ default: m.StatsView })));
const RoomsView = lazy(() => import("../rooms/RoomsView").then((m) => ({ default: m.RoomsView })));
const SettingsView = lazy(() =>
  import("../settings/SettingsView").then((m) => ({ default: m.SettingsView }))
);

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
        <Suspense fallback={null}>
          <ActiveView />
        </Suspense>
      </main>
      {quickCaptureOpen && <QuickCapture />}
    </div>
  );
}
