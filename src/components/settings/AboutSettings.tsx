import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { Download, RefreshCw } from "lucide-react";
import { SettingsSection } from "./SettingsControls";

export function AboutSettings() {
  const [version, setVersion] = useState("");
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [update, setUpdate] = useState<Update | null>(null);
  const [updateMessage, setUpdateMessage] = useState("");

  useEffect(() => {
    getVersion().then(setVersion).catch(() => setVersion(""));
  }, []);

  const handleCheckUpdates = async () => {
    setCheckingUpdates(true);
    setUpdateMessage("");
    try {
      const available = await check();
      setUpdate(available);
      setUpdateMessage(
        available
          ? `Update available: v${available.version} (you have v${version}).`
          : `You're up to date on v${version}.`
      );
    } catch {
      setUpdateMessage("Couldn't check for updates. Try again later.");
    } finally {
      setCheckingUpdates(false);
    }
  };

  const handleInstallUpdate = async () => {
    if (!update) return;
    setInstalling(true);
    setUpdateMessage(`Downloading v${update.version}...`);
    try {
      await update.downloadAndInstall();
      await relaunch();
    } catch {
      setUpdateMessage("Couldn't install the update. Try again later.");
      setInstalling(false);
    }
  };

  return (
    <SettingsSection title="ABOUT">
      <div className="text-sm">ZoneFlow for Windows{version ? ` v${version}` : ""}</div>
      <p className="text-xs text-zf-text-secondary">
        Cross-platform focus tracker with timer, tasks, ideas, and room sessions.
      </p>
      <div className="flex gap-2">
        <button
          onClick={handleCheckUpdates}
          disabled={checkingUpdates || installing}
          className="px-3 py-2 rounded-lg bg-zf-surface-light text-sm disabled:opacity-40 flex items-center gap-2"
        >
          <RefreshCw size={14} className={checkingUpdates ? "animate-spin" : ""} />
          {checkingUpdates ? "Checking..." : "Check for updates"}
        </button>
        {update && (
          <button
            onClick={handleInstallUpdate}
            disabled={installing}
            className="px-3 py-2 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium disabled:opacity-40 flex items-center gap-2"
          >
            <Download size={14} />
            {installing ? "Installing..." : "Install and restart"}
          </button>
        )}
      </div>
      {updateMessage && (
        <p className="text-xs text-zf-text-secondary">{updateMessage}</p>
      )}
    </SettingsSection>
  );
}
