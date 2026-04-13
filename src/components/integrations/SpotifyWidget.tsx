import { useEffect, useState } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useTimerStore } from "../../stores/timerStore";
import {
  getPlaylists,
  playPlaylist,
  pausePlayback,
  resumePlayback,
  skipTrack,
  startPolling,
  stopPolling,
  isSpotifyConnected,
  getSpotifyAuthUrl,
  disconnectSpotify,
  FOCUS_PLAYLISTS,
} from "../../services/spotify";
import type { SpotifyTrack, SpotifyPlaylist } from "../../types";
import { Music, Play, Pause, SkipForward, ExternalLink, X } from "lucide-react";

export function SpotifyWidget() {
  const spotifyEnabled = useSettingsStore((s) => s.settings.spotifyEnabled);
  const timerState = useTimerStore((s) => s.state);
  const timerMode = useTimerStore((s) => s.mode);
  const [track, setTrack] = useState<SpotifyTrack | null>(null);
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [showPlaylists, setShowPlaylists] = useState(false);
  const connected = isSpotifyConnected();

  // Poll now playing when connected and timer is running
  useEffect(() => {
    if (!spotifyEnabled || !connected) return;
    if (timerState === "running") {
      startPolling(setTrack);
      return () => stopPolling();
    } else {
      stopPolling();
    }
  }, [spotifyEnabled, connected, timerState]);

  // Auto-play on focus start, auto-pause on break (matches macOS MusicIntegration)
  useEffect(() => {
    if (!spotifyEnabled || !connected) return;
    if (timerState === "running" && timerMode === "focus") {
      resumePlayback();
    } else if (timerState === "running" && (timerMode === "break" || timerMode === "longBreak")) {
      pausePlayback();
    }
  }, [timerState, timerMode, spotifyEnabled, connected]);

  // Load playlists on demand
  const handleShowPlaylists = async () => {
    if (playlists.length === 0) {
      const pl = await getPlaylists();
      setPlaylists(pl);
    }
    setShowPlaylists(!showPlaylists);
  };

  if (!spotifyEnabled) return null;

  if (!connected) {
    return (
      <div className="bg-zf-surface-light rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <Music size={14} className="text-[#1DB954]" />
          <span className="text-xs font-medium">Spotify</span>
        </div>
        <button
          onClick={() => {
            const url = getSpotifyAuthUrl();
            window.open(url, "_blank");
          }}
          className="w-full py-2 rounded-lg bg-[#1DB954] text-black text-xs font-medium"
        >
          Connect Spotify
        </button>
      </div>
    );
  }

  return (
    <div className="bg-zf-surface-light rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Music size={14} className="text-[#1DB954]" />
          <span className="text-xs font-medium">Spotify</span>
        </div>
        <button
          onClick={disconnectSpotify}
          className="text-zf-text-secondary hover:text-white p-0.5"
          title="Disconnect"
        >
          <X size={12} />
        </button>
      </div>

      {/* Now Playing */}
      {track ? (
        <div className="flex items-center gap-2.5 mb-2">
          {track.albumArt && (
            <img
              src={track.albumArt}
              alt={track.album}
              className="w-10 h-10 rounded"
            />
          )}
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium truncate">{track.name}</div>
            <div className="text-[10px] text-zf-text-secondary truncate">{track.artist}</div>
          </div>
        </div>
      ) : (
        <div className="text-xs text-zf-text-secondary mb-2">No track playing</div>
      )}

      {/* Controls */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => (track?.isPlaying ? pausePlayback() : resumePlayback())}
          className="p-1.5 rounded text-zf-text-secondary hover:text-white hover:bg-zf-surface"
        >
          {track?.isPlaying ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button
          onClick={skipTrack}
          className="p-1.5 rounded text-zf-text-secondary hover:text-white hover:bg-zf-surface"
        >
          <SkipForward size={14} />
        </button>
        <button
          onClick={handleShowPlaylists}
          className="ml-auto p-1.5 rounded text-zf-text-secondary hover:text-white hover:bg-zf-surface"
          title="Playlists"
        >
          <ExternalLink size={14} />
        </button>
      </div>

      {/* Playlist picker */}
      {showPlaylists && (
        <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
          {/* Curated presets */}
          <div className="text-[10px] text-zf-text-secondary font-bold tracking-wider mb-1">FOCUS PLAYLISTS</div>
          {FOCUS_PLAYLISTS.map((p) => (
            <button
              key={p.uri}
              onClick={() => { playPlaylist(p.uri); setShowPlaylists(false); }}
              className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-zf-surface truncate"
            >
              {p.name}
            </button>
          ))}

          {/* User playlists */}
          {playlists.length > 0 && (
            <>
              <div className="text-[10px] text-zf-text-secondary font-bold tracking-wider mt-2 mb-1">YOUR PLAYLISTS</div>
              {playlists.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { playPlaylist(`spotify:playlist:${p.id}`); setShowPlaylists(false); }}
                  className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-zf-surface flex items-center gap-2 truncate"
                >
                  {p.imageUrl && <img src={p.imageUrl} alt="" className="w-5 h-5 rounded" />}
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
