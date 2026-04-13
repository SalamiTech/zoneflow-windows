import { useState } from "react";
import { useTaskStore } from "../../stores/taskStore";
import { Plus, Trash2, ArrowRight, Lightbulb } from "lucide-react";

export function IdeasView() {
  const { ideas, addIdea, deleteIdea, convertIdeaToTask } = useTaskStore();
  const [newIdea, setNewIdea] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdea.trim()) return;
    addIdea(newIdea.trim());
    setNewIdea("");
  };

  const activeIdeas = ideas.filter((i) => !i.converted_to_task);

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-xl mx-auto">
        <h1 className="text-xl font-bold mb-2">Ideas</h1>
        <p className="text-sm text-zf-text-secondary mb-6">
          Capture thoughts during focus sessions. Convert to tasks when ready.
        </p>

        {/* Add idea */}
        <form onSubmit={handleAdd} className="flex gap-2 mb-6">
          <input
            type="text"
            value={newIdea}
            onChange={(e) => setNewIdea(e.target.value)}
            placeholder="Capture an idea..."
            className="flex-1 bg-zf-surface border border-zf-divider rounded-lg px-4 py-2.5 text-sm text-white outline-none focus:border-zf-accent/50 transition-colors"
          />
          <button
            type="submit"
            disabled={!newIdea.trim()}
            className="p-2.5 rounded-lg bg-zf-accent text-zf-bg disabled:opacity-30 transition-opacity"
          >
            <Plus size={18} />
          </button>
        </form>

        {activeIdeas.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-zf-text-secondary">
            <Lightbulb size={32} />
            <p className="text-sm">No ideas yet. Capture one above!</p>
          </div>
        ) : (
          <div className="space-y-2">
            {activeIdeas.map((idea) => (
              <div
                key={idea.id}
                className="group flex items-start gap-3 p-3 bg-zf-surface rounded-lg"
              >
                <Lightbulb size={16} className="text-zf-warning mt-0.5 shrink-0" />
                <span className="flex-1 text-sm">{idea.text}</span>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => convertIdeaToTask(idea.id)}
                    className="p-1.5 rounded text-zf-text-secondary hover:text-zf-accent transition-colors"
                    title="Convert to task"
                  >
                    <ArrowRight size={14} />
                  </button>
                  <button
                    onClick={() => deleteIdea(idea.id)}
                    className="p-1.5 rounded text-zf-text-secondary hover:text-zf-danger transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
