import { useEffect, useState } from "react";
import { useFocusShieldStore } from "../../stores/focusShieldStore";
import { useTimerStore } from "../../stores/timerStore";
import { ShieldAlert, ShieldCheck } from "lucide-react";

export function FocusGateOverlay() {
  const {
    focusGateOpen,
    breakGateOpen,
    breakGateRemaining,
    closeFocusGate,
    closeBreakGate,
  } = useFocusShieldStore();
  const skip = useTimerStore((s) => s.skip);
  const [focusGateCountdown, setFocusGateCountdown] = useState(5);

  useEffect(() => {
    if (!focusGateOpen) {
      setFocusGateCountdown(5);
      return;
    }
    const timer = setInterval(() => {
      setFocusGateCountdown((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [focusGateOpen]);

  if (!focusGateOpen && !breakGateOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-zf-surface border border-zf-divider rounded-2xl p-6">
        {focusGateOpen && (
          <>
            <div className="flex items-center gap-2 text-zf-warning mb-2">
              <ShieldAlert size={18} />
              <h3 className="text-base font-semibold">Focus Gate Active</h3>
            </div>
            <p className="text-sm text-zf-text-secondary mb-4">
              Multiple distractions were detected. Take a breath and recommit to this session.
            </p>
            <button
              onClick={closeFocusGate}
              disabled={focusGateCountdown > 0}
              className="w-full py-2.5 rounded-lg bg-zf-accent text-zf-bg text-sm font-semibold disabled:opacity-40"
            >
              {focusGateCountdown > 0
                ? `Continue in ${focusGateCountdown}s`
                : "Return to Focus"}
            </button>
          </>
        )}

        {breakGateOpen && (
          <>
            <div className="flex items-center gap-2 text-zf-break mb-2">
              <ShieldCheck size={18} />
              <h3 className="text-base font-semibold">Break Enforcement</h3>
            </div>
            <p className="text-sm text-zf-text-secondary mb-4">
              You still have about {Math.max(1, Math.ceil(breakGateRemaining / 60))} min left on
              break. Keep resting for better focus quality.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={closeBreakGate}
                className="py-2 rounded-lg border border-zf-divider text-zf-text-secondary hover:text-white"
              >
                Stay on Break
              </button>
              <button
                onClick={() => {
                  closeBreakGate();
                  skip();
                }}
                className="py-2 rounded-lg bg-zf-warning text-zf-bg font-semibold"
              >
                Skip Anyway
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
