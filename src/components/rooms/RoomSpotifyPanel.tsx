import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "../../stores/authStore";
import { useRoomStore } from "../../stores/roomStore";
import { useSettingsStore } from "../../stores/settingsStore";
import {
  FOCUS_PLAYLISTS,
  disconnectSpotify,
  getCurrentTrack,
  getSpotifyAuthUrl,
  isSpotifyConnected,
  pausePlayback,
  playPlaylist,
  resumePlayback,
  skipTrack,
} from "../../services/spotify";
import { Link2, Music, Pause, Play, SkipForward, Unlink } from "lucide-react";

export function RoomSpotifyPanel({ isHost }: { isHost: boolean }) {
  const user = useAuthStore((s) => s.user);
  const spotifyEnabled = useSettingsStore((s) => s.settings.spotifyEnabled);
  const spotifyDefaultPlaylistUri = useSettingsStore((s) => s.settings.spotifyDefaultPlaylistUri);
  const sharedTrack = useRoomStore((s) => s.sharedSpotifyTrack);
  const lastSpotifySignal = useRoomStore((s) => s.lastSpotifySignal);
  const setSharedSpotifyTrack = useRoomStore((s) => s.setSharedSpotifyTrack);
  const broadcastSpotifySignal = useRoomStore((s) => s.broadcastSpotifySignal);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const lastHandledNonce = useRef<number | null>(null);

  useEffect(() => {
    const refresh = () => setConnected(isSpotifyConnected());
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);

  useEffect(() => {
    if (!isHost || !spotifyEnabled || !connected || !user) return;

    let cancelled = false;
    const syncHostTrack = async () => {
      const track = await getCurrentTrack();
      if (cancelled) return;
      setSharedSpotifyTrack(track);
      await broadcastSpotifySignal({
        action: "snapshot",
        byUserId: user.id,
        track,
      });
    };

    syncHostTrack();
    const interval = setInterval(syncHostTrack, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [
    isHost,
    spotifyEnabled,
    connected,
    user,
    setSharedSpotifyTrack,
    broadcastSpotifySignal,
  ]);

  useEffect(() => {
    if (isHost || !spotifyEnabled || !connected || !lastSpotifySignal || !user) return;
    if (lastSpotifySignal.byUserId === user.id) return;
    if (lastHandledNonce.current === lastSpotifySignal.nonce) return;
    lastHandledNonce.current = lastSpotifySignal.nonce;

    const applyRemoteAction = async () => {
      try {
        if (lastSpotifySignal.action === "playlist" && lastSpotifySignal.playlistUri) {
          await playPlaylist(lastSpotifySignal.playlistUri);
          return;
        }
        if (lastSpotifySignal.action === "play") {
          await resumePlayback();
          return;
        }
        if (lastSpotifySignal.action === "pause") {
          await pausePlayback();
          return;
        }
        if (lastSpotifySignal.action === "skip") {
          await skipTrack();
        }
      } catch {
        // Keep room UI responsive even when local playback cannot follow host state.
      }
    };

    void applyRemoteAction();
  }, [isHost, spotifyEnabled, connected, lastSpotifySignal, user]);

  const handleHostAction = async (
    action: "play" | "pause" | "skip" | "playlist" | "test",
    playlistUri?: string
  ) => {
    if (!user) return;
    setBusy(true);
    setNotice("");
    try {
      if (action === "playlist" && playlistUri) {
        await playPlaylist(playlistUri);
      } else if (action === "play") {
        await resumePlayback();
      } else if (action === "pause") {
        await pausePlayback();
      } else if (action === "skip") {
        await skipTrack();
      }

      const track = await getCurrentTrack();
      setSharedSpotifyTrack(track);
      await broadcastSpotifySignal({
        action,
        byUserId: user.id,
        playlistUri,
        track,
      });
    } catch {
      setNotice("Unable to control playback. Open Spotify and ensure a device is active.");
    } finally {
      setBusy(false);
    }
  };

  if (!spotifyEnabled) {
    return (
      <div className="text-xs text-zf-text-secondary bg-zf-surface-light rounded-lg px-3 py-2">
        Enable Spotify in Settings to share a room soundtrack.
      </div>
    );
  }

  return (
    <div className="bg-zf-surface-light rounded-lg p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Music size={13} className="text-[#1DB954]" />
          <span className="text-xs font-medium">Shared Spotify</span>
        </div>
        <span className={`text-[10px] ${connected ? "text-zf-break" : "text-zf-text-secondary"}`}>
          {connected ? "Connected" : "Not connected"}
        </span>
      </div>

      {!connected && (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => window.open(getSpotifyAuthUrl(), "_blank")}
            className="py-2 rounded-lg bg-[#1DB954] text-black text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Link2 size={11} />
            Connect
          </button>
          <button
            onClick={() => {
              disconnectSpotify();
              setConnected(false);
            }}
            className="py-2 rounded-lg border border-zf-divider text-xs text-zf-text-secondary flex items-center justify-center gap-1.5"
          >
            <Unlink size={11} />
            Disconnect
          </button>
        </div>
      )}

      {sharedTrack ? (
        <div className="flex items-center gap-2.5">
          {sharedTrack.albumArt && (
            <img src={sharedTrack.albumArt} alt={sharedTrack.album} className="w-10 h-10 rounded" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium truncate">{sharedTrack.name}</div>
            <div className="text-[10px] text-zf-text-secondary truncate">{sharedTrack.artist}</div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-zf-text-secondary">
          {isHost ? "No active track yet." : "Waiting for host to start the soundtrack."}
        </p>
      )}

      {isHost && connected && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => handleHostAction(sharedTrack?.isPlaying ? "pause" : "play")}
              disabled={busy}
              className="py-2 rounded-lg bg-zf-bg border border-zf-divider text-zf-text-secondary flex items-center justify-center disabled:opacity-30"
            >
              {sharedTrack?.isPlaying ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button
              onClick={() => handleHostAction("skip")}
              disabled={busy}
              className="py-2 rounded-lg bg-zf-bg border border-zf-divider text-zf-text-secondary flex items-center justify-center disabled:opacity-30"
            >
              <SkipForward size={13} />
            </button>
            <button
              onClick={() => {
                disconnectSpotify();
                setConnected(false);
              }}
              className="py-2 rounded-lg bg-zf-bg border border-zf-divider text-zf-text-secondary flex items-center justify-center"
              title="Disconnect"
            >
              <Unlink size={13} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {FOCUS_PLAYLISTS.map((playlist) => (
              <button
                key={playlist.uri}
                onClick={() => handleHostAction("playlist", playlist.uri)}
                disabled={busy}
                className={`rounded-lg px-2 py-1.5 text-[10px] text-left ${
                  spotifyDefaultPlaylistUri === playlist.uri
                    ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                    : "bg-zf-bg border border-zf-divider text-zf-text-secondary"
                }`}
              >
                {playlist.name}
              </button>
            ))}
          </div>
        </>
      )}

      {!isHost && (
        <p className="text-[10px] text-zf-text-secondary">
          Host controls soundtrack and syncs playback across room members.
        </p>
      )}
      {lastSpotifySignal && (
        <p className="text-[10px] text-zf-text-secondary">
          Sync: {lastSpotifySignal.action.toUpperCase()} ({new Date(lastSpotifySignal.sentAt).toLocaleTimeString()})
        </p>
      )}
      {isHost && connected && (
        <button
          onClick={() => handleHostAction("test")}
          disabled={busy}
          className="w-full py-1.5 rounded-lg border border-zf-divider text-[10px] text-zf-text-secondary disabled:opacity-30"
        >
          Send Test Sync
        </button>
      )}
      {notice && <p className="text-[10px] text-zf-warning">{notice}</p>}
    </div>
  );
}
