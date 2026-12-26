import { useEffect, useState } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useTaskStore } from "../../stores/taskStore";
import { Music, Link2 } from "lucide-react";
import type { AppSettings, SpotifyPlaylist } from "../../types";
import { createNotionPage, searchNotionDatabases } from "../../services/notion";
import { fetchCalendars } from "../../services/calendar";
import {
  FOCUS_PLAYLISTS,
  disconnectSpotify,
  getClientId,
  getPlaylists,
  isSpotifyConnected,
  playPlaylist,
  setClientId,
  startSpotifyAuth,
} from "../../services/spotify";
import { SettingsInput, SettingsSection, SettingsToggle } from "./SettingsControls";

export function IntegrationsSettings() {
  const { settings, updateSetting } = useSettingsStore();
  const ideas = useTaskStore((s) => s.ideas);
  const [notionDatabases, setNotionDatabases] = useState<{ id: string; title: string }[]>([]);
  const [loadingNotionDb, setLoadingNotionDb] = useState(false);
  const [spotifyConnected, setSpotifyConnected] = useState(false);
  const [spotifyClientIdDraft, setSpotifyClientIdDraft] = useState("");
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [loadingSpotifyPlaylists, setLoadingSpotifyPlaylists] = useState(false);
  const [spotifyNotice, setSpotifyNotice] = useState("");
  const [calendarOptions, setCalendarOptions] = useState<{ id: string; name: string }[]>([]);
  const [loadingCalendars, setLoadingCalendars] = useState(false);
  const [calendarNotice, setCalendarNotice] = useState("");
  const [notionNotice, setNotionNotice] = useState("");

  useEffect(() => {
    setSpotifyConnected(isSpotifyConnected());
    setSpotifyClientIdDraft(settings.spotifyClientId || getClientId());
    const handleWindowFocus = () => {
      setSpotifyConnected(isSpotifyConnected());
    };
    window.addEventListener("focus", handleWindowFocus);
    return () => window.removeEventListener("focus", handleWindowFocus);
  }, [settings.spotifyClientId]);

  const handleLoadNotionDatabases = async () => {
    if (!settings.notionToken.trim()) return;
    setLoadingNotionDb(true);
    const list = await searchNotionDatabases(settings.notionToken.trim());
    setNotionDatabases(list);
    setLoadingNotionDb(false);
  };

  const handleSpotifyConnect = async () => {
    const clientId = spotifyClientIdDraft.trim() || getClientId();
    setClientId(clientId);
    updateSetting("spotifyClientId", clientId);
    try {
      await startSpotifyAuth(clientId);
      setSpotifyNotice("Spotify authorization opened in your browser.");
    } catch {
      setSpotifyNotice("Couldn't open the browser for Spotify authorization.");
    }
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

  const handleSyncIdeasToNotion = async () => {
    const token = settings.notionToken.trim();
    const databaseId = settings.notionDatabaseId.trim();
    const activeIdeas = ideas.filter((idea) => !idea.converted_to_task);
    if (!token || !databaseId || activeIdeas.length === 0) return;

    setNotionNotice("Syncing ideas...");
    let synced = 0;
    for (const idea of activeIdeas) {
      const title = idea.text.length > 80 ? `${idea.text.slice(0, 77)}...` : idea.text;
      const page = await createNotionPage(token, databaseId, title, idea.text);
      if (page) synced += 1;
    }
    setNotionNotice(
      synced > 0
        ? `Synced ${synced} idea${synced === 1 ? "" : "s"} to Notion.`
        : "No ideas synced. Check the token, database, and sharing permissions."
    );
  };

  return (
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
        <button
          onClick={handleSyncIdeasToNotion}
          disabled={
            !settings.notionToken.trim() ||
            !settings.notionDatabaseId.trim() ||
            ideas.filter((idea) => !idea.converted_to_task).length === 0
          }
          className="px-3 py-2 rounded-lg bg-zf-surface-light text-sm disabled:opacity-40"
        >
          Sync Ideas
        </button>
        {notionNotice && (
          <p className="text-xs text-zf-text-secondary">{notionNotice}</p>
        )}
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
  );
}
