import { useEffect, useState } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useTimerStore } from "../../stores/timerStore";
import { useAuthStore } from "../../stores/authStore";
import { useTaskStore } from "../../stores/taskStore";
import { useAlertStore } from "../../stores/alertStore";
import { useFocusShieldStore } from "../../stores/focusShieldStore";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import {
  FOCUS_DURATION_OPTIONS,
  BREAK_DURATION_OPTIONS,
  LONG_BREAK_DURATION_OPTIONS,
  AMBIENT_SOUNDS,
  TIMER_PRESETS,
} from "../../lib/constants";
import { workspaceColors } from "../../lib/theme";
import { LogOut, User, Download, Palette, Music, RefreshCw, Link2 } from "lucide-react";
import { AuthView } from "../auth/AuthView";
import type { AppSettings, SpotifyPlaylist } from "../../types";
import { searchNotionDatabases } from "../../services/notion";
import { fetchCalendars } from "../../services/calendar";
import {
  FOCUS_PLAYLISTS,
  disconnectSpotify,
  getClientId,
  getPlaylists,
  getSpotifyAuthUrl,
  isSpotifyConnected,
  playPlaylist,
  setClientId,
} from "../../services/spotify";

type SettingsTab = "general" | "timer" | "shield" | "workspaces" | "integrations" | "about";

const tabs: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "timer", label: "Timer" },
  { id: "shield", label: "Shield" },
  { id: "workspaces", label: "Workspaces" },
  { id: "integrations", label: "Integrations" },
  { id: "about", label: "About" },
];

export function SettingsView() {
  const { settings, updateSetting } = useSettingsStore();
  const setDurations = useTimerStore((s) => s.setDurations);
  const setSessionsBeforeLongBreak = useTimerStore((s) => s.setSessionsBeforeLongBreak);
  const applyPreset = useTimerStore((s) => s.applyPreset);
  const { user, profile, signOut, updateProfile } = useAuthStore();
  const { tasks, workspaces, fetchWorkspaces, addWorkspace, deleteWorkspace } = useTaskStore();
  const [showAuth, setShowAuth] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [displayNameDraft, setDisplayNameDraft] = useState("");
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [newWorkspaceColor, setNewWorkspaceColor] = useState(workspaceColors[0]);
  const alerts = useAlertStore((s) => s.alerts);
  const addAlert = useAlertStore((s) => s.addAlert);
  const deleteAlert = useAlertStore((s) => s.deleteAlert);
  const toggleAlert = useAlertStore((s) => s.toggleAlert);
  const avgShieldScore = useFocusShieldStore((s) => s.avgScore());
  const totalShieldDistractions = useFocusShieldStore((s) => s.totalDistractions());
  const topShieldApps = useFocusShieldStore((s) => s.topDistractingApps());
  const dndSupported = useFocusShieldStore((s) => s.dndSupported);
  const dndActive = useFocusShieldStore((s) => s.dndActive);
  const setDndState = useFocusShieldStore((s) => s.setDndState);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertStart, setAlertStart] = useState("09:00");
  const [alertEnd, setAlertEnd] = useState("09:30");
  const [notionDatabases, setNotionDatabases] = useState<{ id: string; title: string }[]>([]);
  const [loadingNotionDb, setLoadingNotionDb] = useState(false);
  const [checkingDnd, setCheckingDnd] = useState(false);
  const [spotifyConnected, setSpotifyConnected] = useState(false);
  const [spotifyClientIdDraft, setSpotifyClientIdDraft] = useState("");
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [loadingSpotifyPlaylists, setLoadingSpotifyPlaylists] = useState(false);
  const [spotifyNotice, setSpotifyNotice] = useState("");
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateMessage, setUpdateMessage] = useState("");
  const [calendarOptions, setCalendarOptions] = useState<{ id: string; name: string }[]>([]);
  const [loadingCalendars, setLoadingCalendars] = useState(false);
  const [calendarNotice, setCalendarNotice] = useState("");

  useEffect(() => {
    setDisplayNameDraft(profile?.display_name ?? "");
  }, [profile?.display_name]);

  useEffect(() => {
    if (user) fetchWorkspaces();
  }, [user, fetchWorkspaces]);

  useEffect(() => {
    setSpotifyConnected(isSpotifyConnected());
    setSpotifyClientIdDraft(settings.spotifyClientId || getClientId());
    const handleWindowFocus = () => {
      setSpotifyConnected(isSpotifyConnected());
    };
    window.addEventListener("focus", handleWindowFocus);
    return () => window.removeEventListener("focus", handleWindowFocus);
  }, [settings.spotifyClientId]);

  const handleDurationChange = (type: "focus" | "break" | "longBreak", minutes: number) => {
    const seconds = minutes * 60;
    const newSettings = { ...settings };
    if (type === "focus") newSettings.focusDuration = seconds;
    else if (type === "break") newSettings.breakDuration = seconds;
    else newSettings.longBreakDuration = seconds;

    updateSetting(`${type}Duration` as keyof AppSettings, seconds);
    setDurations(
      newSettings.focusDuration,
      newSettings.breakDuration,
      newSettings.longBreakDuration
    );
  };

  const handleCreateWorkspace = async () => {
    if (!newWorkspaceName.trim()) return;
    await addWorkspace(newWorkspaceName.trim(), newWorkspaceColor);
    setNewWorkspaceName("");
  };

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

  const handleLoadNotionDatabases = async () => {
    if (!settings.notionToken.trim()) return;
    setLoadingNotionDb(true);
    const list = await searchNotionDatabases(settings.notionToken.trim());
    setNotionDatabases(list);
    setLoadingNotionDb(false);
  };

  const refreshDndStatus = async () => {
    setCheckingDnd(true);
    try {
      const state = await invoke<{ supported: boolean; enabled: boolean }>(
        "get_focus_assist_state"
      );
      setDndState(state.supported, state.enabled);
    } catch {
      setDndState(false, false);
    } finally {
      setCheckingDnd(false);
    }
  };

  const handleSpotifyConnect = () => {
    const clientId = spotifyClientIdDraft.trim() || getClientId();
    setClientId(clientId);
    updateSetting("spotifyClientId", clientId);
    window.open(getSpotifyAuthUrl(clientId), "_blank");
    setSpotifyNotice("Spotify authorization opened in your browser.");
  };

  const handleSpotifyDisconnect = () => {
    disconnectSpotify();
    setSpotifyConnected(false);
    setSpotifyPlaylists([]);
    setSpotifyNotice("Spotify disconnected.");
  };

  const handleLoadSpotifyPlaylists = async () => {
    setLoadingSpotifyPlaylists(true);
    const list = await getPlaylists();
    setSpotifyPlaylists(list);
    setLoadingSpotifyPlaylists(false);
  };

  const handlePlayPlaylist = async (uri: string, label: string) => {
    try {
      await playPlaylist(uri);
      updateSetting("spotifyDefaultPlaylistUri", uri);
      setSpotifyNotice(`Playing ${label}`);
    } catch {
      setSpotifyNotice("Could not start playback. Ensure Spotify has an active device.");
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdates(true);
    setUpdateMessage("");
    try {
      const version = await getVersion();
      const checkedAt = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      setUpdateMessage(`You're up to date on v${version} (checked ${checkedAt}).`);
    } catch {
      setUpdateMessage("Update check is unavailable in browser mode.");
    } finally {
      setCheckingUpdates(false);
    }
  };

  const handleLoadCalendars = async () => {
    if (
      settings.calendarProvider === "local" ||
      !settings.calendarAccessToken.trim()
    ) {
      setCalendarNotice("Provide a provider token to load calendars.");
      return;
    }

    setLoadingCalendars(true);
    const calendars = await fetchCalendars(
      settings.calendarProvider,
      settings.calendarAccessToken.trim()
    );
    setLoadingCalendars(false);
    setCalendarOptions(calendars);

    if (calendars.length === 0) {
      setCalendarNotice("No calendars found. Check provider/token permissions.");
      updateSetting("calendarAccessGranted", false);
      return;
    }

    updateSetting("calendarAccessGranted", true);
    if (!settings.calendarName) {
      updateSetting("calendarName", calendars[0].id);
    }
    setCalendarNotice(`Loaded ${calendars.length} calendar${calendars.length > 1 ? "s" : ""}.`);
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      tasks,
      workspaces,
      profile,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zoneflow-export-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-xl font-bold mb-4">Settings</h1>

        <div className="flex gap-2 overflow-x-auto mb-6 pb-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-lg text-sm whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                  : "bg-zf-surface text-zf-text-secondary hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "general" && (
          <>
            <SettingsSection title="ACCOUNT">
              {user ? (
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
              ) : (
                <button
                  onClick={() => setShowAuth(true)}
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
                onChange={(v) => updateSetting("autoStartOnLogin", v)}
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
        )}

        {activeTab === "timer" && (
          <>
            <SettingsSection title="PRESETS">
              <div className="grid grid-cols-2 gap-2">
                {TIMER_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => applyPreset(preset.focus, preset.break, preset.longBreak)}
                    className="bg-zf-surface-light rounded-lg px-3 py-2 text-left hover:bg-zf-surface transition-colors"
                  >
                    <div className="text-sm font-medium">{preset.name}</div>
                    <div className="text-xs text-zf-text-secondary">
                      {preset.focus / 60} / {preset.break / 60} / {preset.longBreak / 60} min
                    </div>
                  </button>
                ))}
              </div>
            </SettingsSection>

            <SettingsSection title="TIMER">
              <SettingsSelect
                label="Focus Duration"
                value={settings.focusDuration / 60}
                options={FOCUS_DURATION_OPTIONS}
                onChange={(v) => handleDurationChange("focus", v)}
                suffix="min"
              />
              <SettingsSelect
                label="Break Duration"
                value={settings.breakDuration / 60}
                options={BREAK_DURATION_OPTIONS}
                onChange={(v) => handleDurationChange("break", v)}
                suffix="min"
              />
              <SettingsSelect
                label="Long Break Duration"
                value={settings.longBreakDuration / 60}
                options={LONG_BREAK_DURATION_OPTIONS}
                onChange={(v) => handleDurationChange("longBreak", v)}
                suffix="min"
              />
              <SettingsSelect
                label="Sessions Before Long Break"
                value={settings.sessionsBeforeLongBreak}
                options={[2, 3, 4, 5, 6, 7, 8]}
                onChange={(v) => {
                  updateSetting("sessionsBeforeLongBreak", v);
                  setSessionsBeforeLongBreak(v);
                }}
              />
              <SettingsToggle
                label="Auto-start Break"
                value={settings.autoStartBreak}
                onChange={(v) => updateSetting("autoStartBreak", v)}
              />
              <SettingsToggle
                label="Auto-start Focus"
                value={settings.autoStartFocus}
                onChange={(v) => updateSetting("autoStartFocus", v)}
              />
            </SettingsSection>

            <SettingsSection title="SOUND">
              <SettingsToggle
                label="Sound Effects"
                value={settings.soundEnabled}
                onChange={(v) => updateSetting("soundEnabled", v)}
              />
              <SettingsToggle
                label="Ambient Sound"
                value={settings.ambientSoundEnabled}
                onChange={(v) => updateSetting("ambientSoundEnabled", v)}
              />
              {settings.ambientSoundEnabled && (
                <>
                  <div className="grid grid-cols-4 gap-2 mt-2">
                    {AMBIENT_SOUNDS.map((sound) => (
                      <button
                        key={sound.id}
                        onClick={() => updateSetting("ambientSound", sound.id)}
                        className={`p-2 rounded-lg text-center text-xs transition-colors ${
                          settings.ambientSound === sound.id
                            ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                            : "bg-zf-surface-light text-zf-text-secondary border border-transparent"
                        }`}
                      >
                        <div className="text-lg mb-0.5">{sound.icon}</div>
                        {sound.name}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3">
                    <label className="text-xs text-zf-text-secondary mb-1 block">Volume</label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.ambientVolume}
                      onChange={(e) => updateSetting("ambientVolume", parseFloat(e.target.value))}
                      className="w-full accent-zf-accent"
                    />
                  </div>
                </>
              )}
            </SettingsSection>
          </>
        )}

        {activeTab === "shield" && (
          <>
            <SettingsSection title="FOCUS SHIELD">
              <SettingsToggle
                label="Enable Focus Shield"
                value={settings.focusShieldEnabled}
                onChange={(v) => updateSetting("focusShieldEnabled", v)}
              />
              <SettingsToggle
                label={`Auto DND ${dndSupported ? "(supported)" : "(fallback mode)"}`}
                value={settings.shieldAutoDnd}
                onChange={(v) => updateSetting("shieldAutoDnd", v)}
              />
              <div className="flex items-center justify-between rounded-lg bg-zf-surface-light px-3 py-2">
                <span className="text-xs text-zf-text-secondary">DND status</span>
                <span
                  className={`text-xs font-semibold ${dndActive ? "text-zf-break" : "text-zf-text-secondary"}`}
                >
                  {dndActive ? "ON" : "OFF"}
                </span>
              </div>
              <button
                onClick={refreshDndStatus}
                disabled={checkingDnd}
                className="px-3 py-2 rounded-lg bg-zf-surface-light text-xs disabled:opacity-40"
              >
                {checkingDnd ? "Checking..." : "Refresh DND status"}
              </button>
              <SettingsToggle
                label="Track Distractions"
                value={settings.shieldDistractionTracking}
                onChange={(v) => updateSetting("shieldDistractionTracking", v)}
              />
              <SettingsToggle
                label="Break Enforcement"
                value={settings.shieldBreakEnforcement}
                onChange={(v) => updateSetting("shieldBreakEnforcement", v)}
              />
              <SettingsToggle
                label="Focus Gate Overlay"
                value={settings.shieldFocusGate}
                onChange={(v) => updateSetting("shieldFocusGate", v)}
              />
              <SettingsToggle
                label="Strict Shield Mode"
                value={settings.shieldStrictMode}
                onChange={(v) => updateSetting("shieldStrictMode", v)}
              />
            </SettingsSection>

            <SettingsSection title="SHIELD STATS">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-zf-surface-light p-3">
                  <div className="text-[10px] text-zf-text-secondary mb-1">Avg Score</div>
                  <div className="text-lg font-bold font-mono text-zf-accent">{avgShieldScore}</div>
                </div>
                <div className="rounded-lg bg-zf-surface-light p-3">
                  <div className="text-[10px] text-zf-text-secondary mb-1">Distractions</div>
                  <div className="text-lg font-bold font-mono text-zf-warning">{totalShieldDistractions}</div>
                </div>
                <div className="rounded-lg bg-zf-surface-light p-3">
                  <div className="text-[10px] text-zf-text-secondary mb-1">Top App</div>
                  <div className="text-sm font-semibold truncate">{topShieldApps[0]?.name ?? "None"}</div>
                </div>
              </div>
              <div className="rounded-lg border border-zf-divider p-3 bg-zf-surface-light/40">
                <div className="text-[10px] text-zf-text-secondary mb-1">Tips</div>
                <p className="text-xs text-zf-text-secondary">
                  {totalShieldDistractions > 8
                    ? "Distractions are high this week. Try shorter focus blocks and stricter gate settings."
                    : "Focus Shield is stable. Keep your current rhythm and review top distracting apps weekly."}
                </p>
              </div>
            </SettingsSection>
          </>
        )}

        {activeTab === "workspaces" && (
          <>
            <SettingsSection title="WORKSPACES">
              {!user ? (
                <p className="text-sm text-zf-text-secondary">
                  Sign in to manage workspaces.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    {workspaces.map((workspace) => (
                      <div key={workspace.id} className="flex items-center gap-3 bg-zf-surface-light rounded-lg px-3 py-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: workspace.color_hex }}
                        />
                        <span className="text-sm flex-1">{workspace.name}</span>
                        <button
                          onClick={() => deleteWorkspace(workspace.id)}
                          className="text-xs text-zf-danger hover:text-red-300"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-zf-divider">
                    <SettingsInput
                      label="New Workspace"
                      value={newWorkspaceName}
                      onChange={setNewWorkspaceName}
                      placeholder="Workspace name"
                    />
                    <div className="flex gap-2 mt-2">
                      {workspaceColors.map((color) => (
                        <button
                          key={color}
                          onClick={() => setNewWorkspaceColor(color)}
                          className={`w-6 h-6 rounded-full border ${
                            newWorkspaceColor === color
                              ? "border-white"
                              : "border-transparent"
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    <button
                      onClick={handleCreateWorkspace}
                      className="mt-3 px-3 py-2 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium"
                    >
                      Add Workspace
                    </button>
                  </div>
                </>
              )}
            </SettingsSection>
          </>
        )}

        {activeTab === "integrations" && (
          <>
            <SettingsSection title="SPOTIFY">
              <SettingsToggle
                label="Enable Spotify Integration"
                value={settings.spotifyEnabled}
                onChange={(v) => updateSetting("spotifyEnabled", v)}
              />

              <div className="rounded-lg border border-zf-divider bg-zf-surface-light p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Music size={14} className="text-[#1DB954]" />
                  <span className="text-sm">
                    {spotifyConnected ? "Connected" : "Not connected"}
                  </span>
                </div>
                <div className={`text-xs ${spotifyConnected ? "text-zf-break" : "text-zf-text-secondary"}`}>
                  {spotifyConnected ? "Ready" : "Needs auth"}
                </div>
              </div>

              <SettingsInput
                label="Spotify Client ID"
                value={spotifyClientIdDraft}
                onChange={setSpotifyClientIdDraft}
                placeholder={getClientId()}
              />

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    const value = spotifyClientIdDraft.trim();
                    if (!value) return;
                    setClientId(value);
                    updateSetting("spotifyClientId", value);
                    setSpotifyNotice("Spotify client ID saved.");
                  }}
                  className="px-3 py-2 rounded-lg bg-zf-surface-light text-xs"
                >
                  Save Client ID
                </button>
                <button
                  onClick={handleSpotifyConnect}
                  className="px-3 py-2 rounded-lg bg-[#1DB954] text-black text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Link2 size={12} />
                  {spotifyConnected ? "Reconnect" : "Connect"}
                </button>
                <button
                  onClick={handleSpotifyDisconnect}
                  disabled={!spotifyConnected}
                  className="px-3 py-2 rounded-lg border border-zf-divider text-xs text-zf-text-secondary disabled:opacity-30"
                >
                  Disconnect
                </button>
              </div>

              {settings.spotifyEnabled && spotifyConnected && (
                <>
                  <div className="text-[10px] font-bold tracking-widest text-zf-text-secondary">
                    FOCUS PLAYLISTS
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {FOCUS_PLAYLISTS.map((playlist) => (
                      <button
                        key={playlist.uri}
                        onClick={() => handlePlayPlaylist(playlist.uri, playlist.name)}
                        className={`rounded-lg px-3 py-2 text-xs text-left ${
                          settings.spotifyDefaultPlaylistUri === playlist.uri
                            ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                            : "bg-zf-surface-light text-zf-text-secondary"
                        }`}
                      >
                        {playlist.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleLoadSpotifyPlaylists}
                      disabled={loadingSpotifyPlaylists}
                      className="px-3 py-2 rounded-lg bg-zf-surface-light text-xs disabled:opacity-30"
                    >
                      {loadingSpotifyPlaylists ? "Loading..." : "Load My Playlists"}
                    </button>
                    <select
                      value={settings.spotifyDefaultPlaylistUri}
                      onChange={(e) => updateSetting("spotifyDefaultPlaylistUri", e.target.value)}
                      className="flex-1 bg-zf-surface-light text-white text-xs rounded-lg px-3 py-2 outline-none border border-zf-divider"
                    >
                      <option value="">Select default playlist</option>
                      {spotifyPlaylists.map((playlist) => (
                        <option key={playlist.id} value={`spotify:playlist:${playlist.id}`}>
                          {playlist.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {spotifyNotice && <p className="text-xs text-zf-text-secondary">{spotifyNotice}</p>}
            </SettingsSection>

            <SettingsSection title="CALENDAR">
              <SettingsToggle
                label="Calendar Integration"
                value={settings.calendarEnabled}
                onChange={(v) => updateSetting("calendarEnabled", v)}
              />

              <div className="rounded-lg border border-zf-divider bg-zf-surface-light p-3 flex items-center justify-between">
                <div className="text-sm">
                  Access {settings.calendarAccessGranted ? "granted" : "not granted"}
                </div>
                <button
                  onClick={() =>
                    updateSetting("calendarAccessGranted", !settings.calendarAccessGranted)
                  }
                  className="px-3 py-1.5 rounded-lg text-xs bg-zf-bg border border-zf-divider"
                >
                  {settings.calendarAccessGranted ? "Revoke" : "Grant Access"}
                </button>
              </div>

              {settings.calendarEnabled && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={settings.calendarProvider}
                      onChange={(e) => {
                        updateSetting(
                          "calendarProvider",
                          e.target.value as AppSettings["calendarProvider"]
                        );
                        updateSetting("calendarName", "");
                        updateSetting("calendarAccessGranted", false);
                        setCalendarOptions([]);
                        setCalendarNotice("");
                      }}
                      className="bg-zf-surface-light text-white text-sm rounded-lg px-3 py-2 outline-none border border-zf-divider"
                    >
                      <option value="local">Windows Calendar</option>
                      <option value="google">Google Calendar</option>
                      <option value="outlook">Outlook</option>
                    </select>
                    <select
                      value={settings.calendarName}
                      onChange={(e) => updateSetting("calendarName", e.target.value)}
                      className="bg-zf-surface-light text-white text-sm rounded-lg px-3 py-2 outline-none border border-zf-divider"
                    >
                      <option value="">Select calendar</option>
                      {calendarOptions.map((calendar) => (
                        <option key={calendar.id} value={calendar.id}>
                          {calendar.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {settings.calendarProvider !== "local" && (
                    <>
                      <SettingsInput
                        label={`${settings.calendarProvider === "google" ? "Google" : "Outlook"} Access Token`}
                        value={settings.calendarAccessToken}
                        onChange={(v) => updateSetting("calendarAccessToken", v)}
                        placeholder="Paste OAuth access token"
                        type="password"
                      />
                      <button
                        onClick={handleLoadCalendars}
                        disabled={loadingCalendars || !settings.calendarAccessToken.trim()}
                        className="px-3 py-2 rounded-lg bg-zf-surface-light text-sm disabled:opacity-40"
                      >
                        {loadingCalendars ? "Loading..." : "Load calendars from provider"}
                      </button>
                    </>
                  )}

                  {calendarNotice && (
                    <p className="text-xs text-zf-text-secondary">{calendarNotice}</p>
                  )}
                </>
              )}
            </SettingsSection>

            <SettingsSection title="PRODUCTIVITY TOOLS">
              <SettingsToggle
                label="Discord Rich Presence"
                value={settings.discordEnabled}
                onChange={(v) => updateSetting("discordEnabled", v)}
              />
              <SettingsInput
                label="Notion API Token"
                value={settings.notionToken}
                onChange={(v) => updateSetting("notionToken", v)}
                placeholder="secret_..."
                type="password"
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={handleLoadNotionDatabases}
                  disabled={!settings.notionToken.trim() || loadingNotionDb}
                  className="px-3 py-2 rounded-lg bg-zf-surface-light text-sm disabled:opacity-40"
                >
                  {loadingNotionDb ? "Loading..." : "Load Databases"}
                </button>
                <select
                  value={settings.notionDatabaseId}
                  onChange={(e) => updateSetting("notionDatabaseId", e.target.value)}
                  className="flex-1 bg-zf-surface-light text-white text-sm rounded-lg px-3 py-2 outline-none border border-zf-divider"
                >
                  <option value="">Select Notion database</option>
                  {notionDatabases.map((db) => (
                    <option key={db.id} value={db.id}>
                      {db.title}
                    </option>
                  ))}
                </select>
              </div>
              <SettingsInput
                label="GitHub Token"
                value={settings.githubToken}
                onChange={(v) => updateSetting("githubToken", v)}
                placeholder="ghp_..."
                type="password"
              />
              <SettingsInput
                label="GitHub Issue URL"
                value={settings.githubIssueUrl}
                onChange={(v) => updateSetting("githubIssueUrl", v)}
                placeholder="https://github.com/org/repo/issues/123"
              />
              <SettingsInput
                label="Linear API Key"
                value={settings.linearToken}
                onChange={(v) => updateSetting("linearToken", v)}
                placeholder="lin_api_..."
                type="password"
              />
              <SettingsInput
                label="Linear Issue URL"
                value={settings.linearIssueUrl}
                onChange={(v) => updateSetting("linearIssueUrl", v)}
                placeholder="https://linear.app/team/issue/ABC-123"
              />
            </SettingsSection>
          </>
        )}

        {activeTab === "about" && (
          <>
            <SettingsSection title="ABOUT">
              <div className="text-sm">ZoneFlow for Windows v1.0.0</div>
              <p className="text-xs text-zf-text-secondary">
                Cross-platform focus tracker with timer, tasks, ideas, and room sessions.
              </p>
              <button
                onClick={handleCheckUpdates}
                disabled={checkingUpdates}
                className="px-3 py-2 rounded-lg bg-zf-surface-light text-sm disabled:opacity-40 flex items-center gap-2"
              >
                <RefreshCw size={14} className={checkingUpdates ? "animate-spin" : ""} />
                {checkingUpdates ? "Checking..." : "Check for updates"}
              </button>
              {updateMessage && (
                <p className="text-xs text-zf-text-secondary">{updateMessage}</p>
              )}
            </SettingsSection>

            <SettingsSection title="DATA">
              <button
                onClick={handleExportData}
                className="w-full py-2.5 rounded-lg bg-zf-accent/20 border border-zf-accent/30 text-zf-accent text-sm font-medium flex items-center justify-center gap-2"
              >
                <Download size={14} />
                Export all data
              </button>
            </SettingsSection>
          </>
        )}

        {showAuth && <AuthView onClose={() => setShowAuth(false)} />}
      </div>
    </div>
  );
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-3">{title}</h3>
      <div className="bg-zf-surface rounded-xl p-4 space-y-4">{children}</div>
    </div>
  );
}

function SettingsToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      <button
        onClick={() => onChange(!value)}
        className={`w-10 h-5 rounded-full transition-colors relative ${value ? "bg-zf-accent" : "bg-zf-surface-light"}`}
      >
        <div
          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${value ? "translate-x-5" : "translate-x-0.5"}`}
        />
      </button>
    </div>
  );
}

function SettingsSelect({
  label,
  value,
  options,
  onChange,
  suffix,
}: {
  label: string;
  value: number;
  options: number[];
  onChange: (v: number) => void;
  suffix?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="bg-zf-surface-light text-white text-sm rounded-lg px-3 py-1.5 outline-none border border-zf-divider"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
            {suffix ? ` ${suffix}` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}

function SettingsInput({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="text-sm mb-1.5 block">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-zf-bg border border-zf-divider rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-zf-accent/50"
      />
    </div>
  );
}
