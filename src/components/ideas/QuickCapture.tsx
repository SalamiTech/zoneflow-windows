import { useState, useEffect, useRef } from "react";
import { useTaskStore } from "../../stores/taskStore";
import { useAppStore } from "../../stores/appStore";
import { X } from "lucide-react";

export function QuickCapture() {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const addIdea = useTaskStore((s) => s.addIdea);
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addIdea(text.trim());
    setText("");
    setQuickCaptureOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-zf-surface border border-zf-divider rounded-xl p-4 w-[400px] shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium">Quick Capture</h3>
          <button
            onClick={() => setQuickCaptureOpen(false)}
            className="p-1 text-zf-text-secondary hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Capture your idea..."
            className="w-full bg-zf-bg border border-zf-divider rounded-lg px-4 py-2.5 text-sm text-white outline-none focus:border-zf-accent/50"
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuickCaptureOpen(false);
            }}
          />
          <p className="text-[10px] text-zf-text-secondary mt-2">
            Press Enter to save, Escape to dismiss
          </p>
        </form>
      </div>
    </div>
  );
}
