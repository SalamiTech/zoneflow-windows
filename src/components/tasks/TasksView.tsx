import { useEffect, useState } from "react";
import { useTaskStore } from "../../stores/taskStore";
import { useAuthStore } from "../../stores/authStore";
import { Plus, Trash2, Check, Circle } from "lucide-react";

export function TasksView() {
  const {
    workspaces,
    selectedWorkspaceId,
    loading,
    fetchTasks,
    fetchWorkspaces,
    addTask,
    toggleTask,
    deleteTask,
    setSelectedWorkspace,
    filteredTasks,
  } = useTaskStore();
  const user = useAuthStore((s) => s.user);
  const [newTaskText, setNewTaskText] = useState("");

  useEffect(() => {
    if (user) {
      fetchTasks();
      fetchWorkspaces();
    }
  }, [user]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    await addTask(newTaskText.trim());
    setNewTaskText("");
  };

  const displayTasks = filteredTasks();
  const activeTasks = displayTasks.filter((t) => !t.is_done);
  const doneTasks = displayTasks.filter((t) => t.is_done);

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
          <h1 className="text-xl font-bold mb-6">Tasks</h1>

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
          <form onSubmit={handleAddTask} className="flex gap-2 mb-6">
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
                    text={task.text}
                    isDone={false}
                    workspaceColor={workspaces.find((w) => w.id === task.workspace_id)?.color_hex}
                    onToggle={() => toggleTask(task.id)}
                    onDelete={() => deleteTask(task.id)}
                  />
                ))}
              </div>

              {activeTasks.length === 0 && (
                <div className="text-center text-zf-text-secondary py-8 text-sm">
                  No active tasks. Add one above!
                </div>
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
  onToggle,
  onDelete,
}: {
  text: string;
  isDone: boolean;
  workspaceColor?: string;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zf-surface transition-colors">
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
