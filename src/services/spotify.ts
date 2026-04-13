import type { SpotifyTrack, SpotifyPlaylist } from "../types";

// Spotify OAuth — uses PKCE flow (no client secret needed in public apps)
// Redirect via custom protocol registered by Tauri: zoneflow://spotify/callback
const REDIRECT_URI = "zoneflow://spotify/callback";
const SCOPES = [
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-read-currently-playing",
  "playlist-read-private",
  "playlist-read-collaborative",
].join(" ");

const TOKEN_KEY = "spotify_access_token";
const REFRESH_KEY = "spotify_refresh_token";
const EXPIRY_KEY = "spotify_token_expiry";
const CLIENT_ID_KEY = "spotify_client_id";

// Default client ID from the macOS app (shared Spotify developer app)
const DEFAULT_CLIENT_ID = "e82049d003b3419390f529ee0582d194";

// Curated focus playlists (same as macOS app)
export const FOCUS_PLAYLISTS = [
  { name: "Lo-Fi Beats", uri: "spotify:playlist:0vvXsWCC9xrXsKd4FyS8kM" },
  { name: "Deep Focus", uri: "spotify:playlist:37i9dQZF1DWZeKCadgRdKQ" },
  { name: "Classical Focus", uri: "spotify:playlist:37i9dQZF1DWWEJlAGA9gs0" },
  { name: "Nature Sounds", uri: "spotify:playlist:37i9dQZF1DX4PP3DA4J0N8" },
] as const;

let accessToken: string | null = null;
let pollInterval: ReturnType<typeof setInterval> | null = null;

// --- Token management ---

export function getClientId(): string {
  return localStorage.getItem(CLIENT_ID_KEY) || DEFAULT_CLIENT_ID;
}

export function setClientId(id: string) {
  localStorage.setItem(CLIENT_ID_KEY, id);
}

export function getSpotifyAuthUrl(clientId?: string): string {
  const id = clientId || getClientId();
  const params = new URLSearchParams({
    client_id: id,
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    show_dialog: "false",
  });
  return `https://accounts.spotify.com/authorize?${params}`;
}

export async function exchangeCodeForToken(code: string): Promise<boolean> {
  const id = getClientId();
  try {
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        client_id: id,
      }),
    });

    if (!res.ok) return false;
    const data = await res.json();
    storeTokens(data.access_token, data.refresh_token, data.expires_in);
    return true;
  } catch {
    return false;
  }
}

async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  const id = getClientId();
  if (!refreshToken) return false;

  try {
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: id,
      }),
    });

    if (!res.ok) return false;
    const data = await res.json();
    storeTokens(data.access_token, data.refresh_token ?? refreshToken, data.expires_in);
    return true;
  } catch {
    return false;
  }
}

function storeTokens(token: string, refresh: string, expiresIn: number) {
  accessToken = token;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(REFRESH_KEY, refresh);
  // Expire 1 minute early to avoid edge cases
  localStorage.setItem(EXPIRY_KEY, String(Date.now() + (expiresIn - 60) * 1000));
}

export function loadSpotifyToken(): string | null {
  if (accessToken) {
    const expiry = Number(localStorage.getItem(EXPIRY_KEY) || 0);
    if (Date.now() < expiry) return accessToken;
    // Token expired, will try refresh on next API call
    accessToken = null;
  }
  const stored = localStorage.getItem(TOKEN_KEY);
  const expiry = Number(localStorage.getItem(EXPIRY_KEY) || 0);
  if (stored && Date.now() < expiry) {
    accessToken = stored;
    return stored;
  }
  return null;
}

export function isSpotifyConnected(): boolean {
  return !!loadSpotifyToken() || !!localStorage.getItem(REFRESH_KEY);
}

export function disconnectSpotify() {
  accessToken = null;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(EXPIRY_KEY);
  stopPolling();
}

// --- API calls ---

async function spotifyFetch(endpoint: string, options?: RequestInit) {
  let token = loadSpotifyToken();

  // Auto-refresh if expired
  if (!token) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) throw new Error("Spotify session expired. Please reconnect.");
    token = accessToken;
  }

  const res = await fetch(`https://api.spotify.com/v1${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (res.status === 401) {
    // Token rejected — try refresh once
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return spotifyFetch(endpoint, options); // Retry with new token
    }
    disconnectSpotify();
    throw new Error("Spotify token expired");
  }

  if (res.status === 204) return null;
  return res.json();
}

export async function getCurrentTrack(): Promise<SpotifyTrack | null> {
  try {
    const data = await spotifyFetch("/me/player/currently-playing");
    if (!data?.item) return null;
    return {
      name: data.item.name,
      artist: data.item.artists.map((a: { name: string }) => a.name).join(", "),
      album: data.item.album.name,
      albumArt: data.item.album.images[0]?.url ?? "",
      isPlaying: data.is_playing,
      progress: data.progress_ms,
      duration: data.item.duration_ms,
    };
  } catch {
    return null;
  }
}

export async function getPlaylists(): Promise<SpotifyPlaylist[]> {
  try {
    const data = await spotifyFetch("/me/playlists?limit=20");
    return (data?.items ?? []).map((p: Record<string, unknown>) => ({
      id: p.id as string,
      name: p.name as string,
      imageUrl: ((p.images as { url: string }[]) ?? [])[0]?.url ?? "",
    }));
  } catch {
    return [];
  }
}

export async function playPlaylist(playlistUri: string) {
  await spotifyFetch("/me/player/play", {
    method: "PUT",
    body: JSON.stringify({ context_uri: playlistUri }),
  });
}

export async function pausePlayback() {
  try {
    await spotifyFetch("/me/player/pause", { method: "PUT" });
  } catch {
    // May fail if already paused
  }
}

export async function resumePlayback() {
  try {
    await spotifyFetch("/me/player/play", { method: "PUT" });
  } catch {
    // May fail if no active device
  }
}

export async function skipTrack() {
  await spotifyFetch("/me/player/next", { method: "POST" });
}

// --- Now Playing polling (5s like macOS) ---

let onTrackUpdate: ((track: SpotifyTrack | null) => void) | null = null;

export function startPolling(callback: (track: SpotifyTrack | null) => void) {
  stopPolling();
  onTrackUpdate = callback;
  pollInterval = setInterval(async () => {
    const track = await getCurrentTrack();
    onTrackUpdate?.(track);
  }, 5000);
  // Immediate first poll
  getCurrentTrack().then((t) => onTrackUpdate?.(t));
}

export function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
  onTrackUpdate = null;
}
