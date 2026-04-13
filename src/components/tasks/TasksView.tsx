import { useEffect, useState } from "react";
import { useTaskStore } from "../../stores/taskStore";
import { useAuthStore } from "../../stores/authStore";
import { Plus, Trash2, Check, Circle, Sparkles, PartyPopper, GripVertical } from "lucide-react";

type TaskFilter = "all" | "active" | "completed";

export function TasksView() {
  const {
    tasks,
    workspaces,
    selectedWorkspaceId,
    loading,
    fetchTasks,
    fetchWorkspaces,
    addTask,
    toggleTask,
    deleteTask,
    reorderTasks,
    setSelectedWorkspace,
    filteredTasks,
    completedTasksToday,
  } = useTaskStore();
  const user = useAuthStore((s) => s.user);
  const [newTaskText, setNewTaskText] = useState("");
  const [newTaskWorkspaceId, setNewTaskWorkspaceId] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchTasks();
      fetchWorkspaces();
    }
  }, [user]);

  useEffect(() => {
    setNewTaskWorkspaceId(selectedWorkspaceId);
  }, [selectedWorkspaceId]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    await addTask(newTaskText.trim(), newTaskWorkspaceId);
    setNewTaskText("");
  };

  const workspaceTasks = filteredTasks();
  const displayTasks = workspaceTasks.filter((task) => {
    if (taskFilter === "active") return !task.is_done;
    if (taskFilter === "completed") return task.is_done;
    return true;
  });
  const activeTasks = displayTasks.filter((t) => !t.is_done);
  const doneTasks = displayTasks.filter((t) => t.is_done);
  const completedCount = completedTasksToday();

  const handleReorder = async (targetTaskId: string) => {
    if (!draggingTaskId || draggingTaskId === targetTaskId) return;
    const activeWorkspaceTasks = workspaceTasks.filter((t) => !t.is_done);
    const orderedActiveIds = activeWorkspaceTasks.map((t) => t.id);
    const sourceIndex = orderedActiveIds.indexOf(draggingTaskId);
    const targetIndex = orderedActiveIds.indexOf(targetTaskId);
    if (sourceIndex < 0 || targetIndex < 0) return;

    const nextActiveIds = [...orderedActiveIds];
    const [moved] = nextActiveIds.splice(sourceIndex, 1);
    nextActiveIds.splice(targetIndex, 0, moved);

    const completedWorkspaceIds = workspaceTasks
      .filter((t) => t.is_done)
      .map((t) => t.id);
    const reorderedWorkspaceIds = [...nextActiveIds, ...completedWorkspaceIds];

    const workspaceIdSet = new Set(workspaceTasks.map((task) => task.id));
    const sortedAllTaskIds = [...tasks]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((task) => task.id);

    let cursor = 0;
    const nextGlobalIds = sortedAllTaskIds.map((id) => {
      if (!workspaceIdSet.has(id)) return id;
      const replacementId = reorderedWorkspaceIds[cursor];
      cursor += 1;
      return replacementId;
    });

    await reorderTasks(nextGlobalIds);
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center h-full text-zf-text-secondary">
        Sign in to manage tasks across devices
      </div>
    );
  }

  return (
    <div className="flex h-full">
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-xl mx-auto">
          <h1 className="text-xl font-bold">Tasks</h1>
          <p className="text-sm text-zf-text-secondary mb-5">
            {completedCount}/{workspaceTasks.length} completed today
          </p>

          {/* Segmented filter */}
          <div className="inline-flex rounded-xl bg-zf-surface p-1 mb-4 border border-zf-divider">
            {(["all", "active", "completed"] as TaskFilter[]).map((filter) => (
              <button
                key={filter}
                onClick={() => setTaskFilter(filter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-colors ${
                  taskFilter === filter
                    ? "bg-zf-surface-light text-white"
                    : "text-zf-text-secondary hover:text-white"
                }`}
              >
                {filter === "all" ? "All" : filter === "active" ? "Active" : "Completed"}
              </button>
            ))}
          </div>

          {/* Workspace filter */}
          <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
            <button
              onClick={() => setSelectedWorkspace(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                !selectedWorkspaceId
                  ? "bg-zf-accent/20 text-zf-accent"
                  : "bg-zf-surface text-zf-text-secondary hover:text-white"
              }`}
            >
              All
            </button>
            {workspaces.map((w) => (
              <button
                key={w.id}
                onClick={() => setSelectedWorkspace(w.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  selectedWorkspaceId === w.id
                    ? "bg-zf-surface-light text-white"
                    : "bg-zf-surface text-zf-text-secondary hover:text-white"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: w.color_hex }}
                />
                {w.name}
              </button>
            ))}
          </div>

          {/* Add task */}
          <form onSubmit={handleAddTask} className="mb-6">
            <div className="flex gap-2 mb-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setNewTaskWorkspaceId(null)}
                className={`px-3 py-1 rounded-lg text-xs whitespace-nowrap transition-colors ${
                  newTaskWorkspaceId === null
                    ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                    : "bg-zf-surface text-zf-text-secondary hover:text-white"
                }`}
              >
                No Workspace
              </button>
              {workspaces.map((workspace) => (
                <button
                  key={`create-${workspace.id}`}
                  type="button"
                  onClick={() => setNewTaskWorkspaceId(workspace.id)}
                  className={`px-3 py-1 rounded-lg text-xs whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    newTaskWorkspaceId === workspace.id
                      ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                      : "bg-zf-surface text-zf-text-secondary hover:text-white"
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: workspace.color_hex }}
                  />
                  {workspace.name}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
            <input
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              placeholder="Add a task..."
              className="flex-1 bg-zf-surface border border-zf-divider rounded-lg px-4 py-2.5 text-sm text-white outline-none focus:border-zf-accent/50 transition-colors"
            />
            <button
              type="submit"
              disabled={!newTaskText.trim()}
              className="p-2.5 rounded-lg bg-zf-accent text-zf-bg disabled:opacity-30 transition-opacity"
            >
              <Plus size={18} />
            </button>
            </div>
          </form>

          {/* Active tasks */}
          {loading ? (
            <div className="text-center text-zf-text-secondary py-8">Loading...</div>
          ) : (
            <>
              <div className="space-y-1">
                {activeTasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    draggable={taskFilter !== "completed"}
                    text={task.text}
                    isDone={false}
                    workspaceColor={workspaces.find((w) => w.id === task.workspace_id)?.color_hex}
                    onDragStart={() => setDraggingTaskId(task.id)}
                    onDrop={() => handleReorder(task.id)}
                    onDragEnd={() => setDraggingTaskId(null)}
                    onToggle={() => toggleTask(task.id)}
                    onDelete={() => deleteTask(task.id)}
                  />
                ))}
              </div>

              {displayTasks.length === 0 && (
                <EmptyState
                  icon={taskFilter === "completed" ? <Sparkles size={20} /> : <PartyPopper size={20} />}
                  title={
                    taskFilter === "completed"
                      ? "No completed tasks yet"
                      : "Everything is done"
                  }
                  subtitle={
                    taskFilter === "completed"
                      ? "Completed tasks will appear here."
                      : "You are caught up. Add a new task to keep momentum."
                  }
                />
              )}

              {/* Completed tasks */}
              {doneTasks.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">
                    COMPLETED ({doneTasks.length})
                  </h3>
                  <div className="space-y-1 opacity-50">
                    {doneTasks.map((task) => (
                      <TaskItem
                        key={task.id}
                        text={task.text}
                        isDone={true}
                        onToggle={() => toggleTask(task.id)}
                        onDelete={() => deleteTask(task.id)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TaskItem({
  text,
  isDone,
  workspaceColor,
  draggable,
  onDragStart,
  onDrop,
  onDragEnd,
  onToggle,
  onDelete,
}: {
  text: string;
  isDone: boolean;
  workspaceColor?: string;
  draggable?: boolean;
  onDragStart?: () => void;
  onDrop?: () => void;
  onDragEnd?: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zf-surface transition-colors"
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={(e) => {
        if (draggable) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop?.();
      }}
      onDragEnd={onDragEnd}
    >
      {!isDone && (
        <span className="text-zf-text-secondary/60 cursor-grab active:cursor-grabbing">
          <GripVertical size={14} />
        </span>
      )}
      <button onClick={onToggle} className="shrink-0">
        {isDone ? (
          <Check size={18} className="text-zf-accent" />
        ) : (
          <Circle size={18} className="text-zf-text-secondary" />
        )}
      </button>
      {workspaceColor && (
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: workspaceColor }}
        />
      )}
      <span className={`flex-1 text-sm ${isDone ? "line-through text-zf-text-secondary" : ""}`}>
        {text}
      </span>
      <button
        onClick={onDelete}
        className="shrink-0 opacity-0 group-hover:opacity-100 p-1 text-zf-text-secondary hover:text-zf-danger transition-all"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="text-center py-10 px-4 rounded-xl border border-dashed border-zf-divider bg-zf-surface/50">
      <div className="w-10 h-10 mx-auto rounded-full bg-zf-surface-light flex items-center justify-center text-zf-accent mb-3">
        {icon}
      </div>
      <h4 className="text-sm font-semibold mb-1">{title}</h4>
      <p className="text-xs text-zf-text-secondary">{subtitle}</p>
    </div>
  );
}
