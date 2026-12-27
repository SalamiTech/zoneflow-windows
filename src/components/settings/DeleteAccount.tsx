import { useState } from "react";
import { Trash2 } from "lucide-react";
import { supabase } from "../../services/supabase";
import { resetSyncState } from "../../services/sync";
import { useAuthStore } from "../../stores/authStore";

/** Deletes the server account; data on this device is kept. */
export function DeleteAccount({ onDeleted }: { onDeleted: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    const user = useAuthStore.getState().user;
    if (!user || confirmText !== "DELETE") return;
    setBusy(true);
    setError("");
    const { error: fnError } = await supabase.functions.invoke("delete-account");
    if (fnError) {
      setError(fnError.message || "Could not delete your account. Please try again.");
      setBusy(false);
      return;
    }
    resetSyncState(user.id);
    // Local scope: the server session is already gone with the account.
    await supabase.auth.signOut({ scope: "local" });
    useAuthStore.setState({ user: null, profile: null });
    onDeleted("Your account was deleted. Your tasks, ideas and alerts are still on this device.");
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 text-xs text-zf-danger hover:underline"
      >
        <Trash2 size={12} /> Delete account
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-zf-danger/40 p-3 space-y-3">
      <p className="text-sm text-zf-danger font-medium">Delete account permanently?</p>
      <p className="text-xs text-zf-text-secondary">
        This removes your account and all synced data (tasks, ideas, alerts, sessions and stats)
        from every device. It cannot be undone. Data on this computer is kept.
      </p>
      <input
        value={confirmText}
        onChange={(e) => setConfirmText(e.target.value)}
        placeholder="Type DELETE to confirm"
        className="w-full bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-zf-danger/50"
      />
      {error && <p className="text-xs text-zf-danger">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={handleDelete}
          disabled={confirmText !== "DELETE" || busy}
          className="px-3 py-2 rounded-lg bg-zf-danger text-white text-sm font-medium disabled:opacity-40"
        >
          {busy ? "Deleting..." : "Delete account"}
        </button>
        <button
          onClick={() => {
            setOpen(false);
            setConfirmText("");
            setError("");
          }}
          disabled={busy}
          className="px-3 py-2 rounded-lg bg-zf-surface-light text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
