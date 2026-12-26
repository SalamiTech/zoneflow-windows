import type { DailyStats, Task, Workspace } from "../types";

function csvEscape(value: string | number | null | undefined): string {
  const raw = value == null ? "" : String(value);
  if (/[",\n]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
  return raw;
}

export function buildStatsCSV(stats: DailyStats[]): string {
  const rows = [...stats]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((stat) => [
      stat.date,
      stat.sessions,
      stat.focus_minutes,
      stat.tasks_done,
    ].map(csvEscape).join(","));
  return ["Date,Sessions,Focus Minutes,Tasks Done", ...rows].join("\n") + "\n";
}

export function buildTasksCSV(tasks: Task[], workspaces: Workspace[]): string {
  const workspaceNames = new Map(workspaces.map((workspace) => [workspace.id, workspace.name]));
  const rows = tasks.map((task) => [
    task.id,
    task.text,
    task.workspace_id ? workspaceNames.get(task.workspace_id) ?? "Unknown" : "Unknown",
    task.is_done ? "Done" : "Active",
    task.created_at,
    task.completed_at ?? "",
  ].map(csvEscape).join(","));
  return ["ID,Text,Workspace,Status,Created,Completed", ...rows].join("\n") + "\n";
}

export function buildFullCSV(stats: DailyStats[], tasks: Task[], workspaces: Workspace[]): string {
  const workspaceNames = new Map(workspaces.map((workspace) => [workspace.id, workspace.name]));
  const statRows = [...stats]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((stat) => [
      stat.date,
      stat.sessions,
      stat.focus_minutes,
      stat.tasks_done,
    ].map(csvEscape).join(","));
  const taskRows = tasks.map((task) => [
    task.text,
    task.workspace_id ? workspaceNames.get(task.workspace_id) ?? "Unknown" : "Unknown",
    task.is_done ? "Done" : "Active",
    task.created_at,
  ].map(csvEscape).join(","));

  return [
    "=== ZONEFLOW EXPORT ===",
    "",
    "--- DAILY STATS ---",
    "Date,Sessions,Focus Minutes,Tasks Done",
    ...statRows,
    "",
    "--- TASKS ---",
    "Text,Workspace,Status,Created",
    ...taskRows,
    "",
  ].join("\n");
}

export function downloadTextFile(filename: string, content: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
