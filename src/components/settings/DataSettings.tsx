import { useTaskStore } from "../../stores/taskStore";
import { useStatsStore } from "../../stores/statsStore";
import { Download } from "lucide-react";
import { buildFullCSV, buildStatsCSV, buildTasksCSV, downloadTextFile } from "../../services/export";
import { SettingsSection } from "./SettingsControls";

type ExportKind = "stats" | "tasks" | "all";

export function DataSettings() {
  const { tasks, workspaces } = useTaskStore();
  const dailyStats = useStatsStore((s) => s.dailyStats);

  const handleExportData = (kind: ExportKind) => {
    const date = new Date().toISOString().slice(0, 10);
    if (kind === "stats") {
      downloadTextFile(`zoneflow-stats-${date}.csv`, buildStatsCSV(dailyStats));
      return;
    }
    if (kind === "tasks") {
      downloadTextFile(`zoneflow-tasks-${date}.csv`, buildTasksCSV(tasks, workspaces));
      return;
    }
    downloadTextFile(`zoneflow-export-${date}.csv`, buildFullCSV(dailyStats, tasks, workspaces));
  };

  return (
    <SettingsSection title="DATA">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          onClick={() => handleExportData("stats")}
          className="py-2.5 rounded-lg bg-zf-accent/20 border border-zf-accent/30 text-zf-accent text-sm font-medium flex items-center justify-center gap-2"
        >
          <Download size={14} />
          Export Stats
        </button>
        <button
          onClick={() => handleExportData("tasks")}
          className="py-2.5 rounded-lg bg-zf-accent/20 border border-zf-accent/30 text-zf-accent text-sm font-medium flex items-center justify-center gap-2"
        >
          <Download size={14} />
          Export Tasks
        </button>
        <button
          onClick={() => handleExportData("all")}
          className="py-2.5 rounded-lg bg-zf-accent/20 border border-zf-accent/30 text-zf-accent text-sm font-medium flex items-center justify-center gap-2"
        >
          <Download size={14} />
          Export All
        </button>
      </div>
    </SettingsSection>
  );
}
