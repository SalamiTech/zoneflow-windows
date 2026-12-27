import { useEffect, useState } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAuthStore } from "../../stores/authStore";
import { useAlertStore } from "../../stores/alertStore";
import { disable as disableAutostart, enable as enableAutostart } from "@tauri-apps/plugin-autostart";
import { LogOut, User, Palette } from "lucide-react";
import type { AppSettings } from "../../types";
import { SettingsInput, SettingsSection, SettingsToggle } from "./SettingsControls";
import { DeleteAccount } from "./DeleteAccount";

export function GeneralSettings({ onSignIn }: { onSignIn: () => void }) {
  const { settings, updateSetting } = useSettingsStore();
  const { user, profile, signOut, updateProfile } = useAuthStore();
  const [displayNameDraft, setDisplayNameDraft] = useState("");
  const alerts = useAlertStore((s) => s.alerts);
  const addAlert = useAlertStore((s) => s.addAlert);
  const deleteAlert = useAlertStore((s) => s.deleteAlert);
  const toggleAlert = useAlertStore((s) => s.toggleAlert);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertStart, setAlertStart] = useState("09:00");
  const [alertEnd, setAlertEnd] = useState("09:30");
  const [accountNotice, setAccountNotice] = useState("");

  useEffect(() => {
    setDisplayNameDraft(profile?.display_name ?? "");
  }, [profile?.display_name]);

  const handleAddAlert = () => {
    if (!alertTitle.trim()) return;
    const [sh, sm] = alertStart.split(":").map(Number);
    const [eh, em] = alertEnd.split(":").map(Number);
    addAlert({
      title: alertTitle.trim(),
      startHour: sh,
      startMinute: sm,
      endHour: eh,
      endMinute: em,
      enabled: true,
      source: "manual",
    });
    setAlertTitle("");
  };

  return (
    <>
      <SettingsSection title="ACCOUNT">
        {accountNotice && <p className="text-xs text-zf-text-secondary">{accountNotice}</p>}
        {user ? (
          <>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-zf-surface-light flex items-center justify-center">
                  <User size={18} className="text-zf-text-secondary" />
                </div>
                <div>
                  <div className="text-sm font-medium">{profile?.display_name || "User"}</div>
                  <div className="text-xs text-zf-text-secondary">{user.email}</div>
                </div>
              </div>
              <button
                onClick={signOut}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-zf-danger hover:bg-zf-surface-light"
              >
                <LogOut size={14} /> Sign Out
              </button>
            </div>
            <DeleteAccount onDeleted={setAccountNotice} />
          </>
        ) : (
          <button
            onClick={onSignIn}
            className="w-full py-2.5 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium"
          >
            Sign In / Create Account
          </button>
        )}
      </SettingsSection>

      {user && (
        <SettingsSection title="PROFILE">
          <SettingsInput
            label="Display Name"
            value={displayNameDraft}
            onChange={setDisplayNameDraft}
            placeholder="Your name"
          />
          <button
            onClick={() => updateProfile({ display_name: displayNameDraft.trim() || null })}
            className="px-3 py-2 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium"
          >
            Save Profile
          </button>
        </SettingsSection>
      )}

      <SettingsSection title="APPEARANCE">
        <div className="flex items-center justify-between">
          <span className="text-sm flex items-center gap-2">
            <Palette size={14} />
            Theme
          </span>
          <div className="inline-flex rounded-lg bg-zf-surface-light p-1">
            {(["system", "light", "dark"] as AppSettings["theme"][]).map((theme) => (
              <button
                key={theme}
                onClick={() => updateSetting("theme", theme)}
                className={`px-2.5 py-1 rounded-md text-xs capitalize transition-colors ${
                  settings.theme === theme
                    ? "bg-zf-accent/20 text-zf-accent"
                    : "text-zf-text-secondary hover:text-white"
                }`}
              >
                {theme}
              </button>
            ))}
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="SYSTEM">
        <SettingsToggle
          label="Show in System Tray"
          value={settings.showSystemTray}
          onChange={(v) => updateSetting("showSystemTray", v)}
        />
        <SettingsToggle
          label="Start on Login"
          value={settings.autoStartOnLogin}
          onChange={(v) =>
            (v ? enableAutostart() : disableAutostart())
              .then(() => updateSetting("autoStartOnLogin", v))
              .catch(console.error)
          }
        />
      </SettingsSection>

      <SettingsSection title="ALERTS">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            value={alertTitle}
            onChange={(e) => setAlertTitle(e.target.value)}
            placeholder="Reminder title"
            className="md:col-span-1 bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-zf-accent/50"
          />
          <input
            type="time"
            value={alertStart}
            onChange={(e) => setAlertStart(e.target.value)}
            className="bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-zf-accent/50"
          />
          <input
            type="time"
            value={alertEnd}
            onChange={(e) => setAlertEnd(e.target.value)}
            className="bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-zf-accent/50"
          />
        </div>
        <button
          onClick={handleAddAlert}
          className="px-3 py-2 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium"
        >
          Add Alert
        </button>
        <div className="space-y-2">
          {alerts.length === 0 ? (
            <p className="text-xs text-zf-text-secondary">No alerts scheduled.</p>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-center gap-3 bg-zf-surface-light rounded-lg px-3 py-2"
              >
                <span
                  className={`w-2 h-2 rounded-full ${alert.enabled ? "bg-zf-break" : "bg-zf-text-secondary/40"}`}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm truncate">{alert.title}</div>
                  <div className="text-[10px] text-zf-text-secondary">
                    {`${alert.startHour}`.padStart(2, "0")}:{`${alert.startMinute}`.padStart(2, "0")} -{" "}
                    {`${alert.endHour}`.padStart(2, "0")}:{`${alert.endMinute}`.padStart(2, "0")}
                  </div>
                </div>
                <button
                  onClick={() => toggleAlert(alert.id)}
                  className="text-xs text-zf-accent"
                >
                  {alert.enabled ? "Disable" : "Enable"}
                </button>
                <button
                  onClick={() => deleteAlert(alert.id)}
                  className="text-xs text-zf-danger"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>
      </SettingsSection>
    </>
  );
}
