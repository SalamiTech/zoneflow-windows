import type { SpotifyTrack, SpotifyPlaylist } from "../types";

const SPOTIFY_CLIENT_ID = ""; // User sets in settings
const REDIRECT_URI = "http://localhost:1420/callback";
const SCOPES = "user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private";

let accessToken: string | null = null;

export function getSpotifyAuthUrl(clientId: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "token",
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    show_dialog: "true",
  });
  return `https://accounts.spotify.com/authorize?${params}`;
}

export function setSpotifyToken(token: string) {
  accessToken = token;
  localStorage.setItem("spotify_token", token);
}

export function loadSpotifyToken(): string | null {
  if (accessToken) return accessToken;
  accessToken = localStorage.getItem("spotify_token");
  return accessToken;
}

async function spotifyFetch(endpoint: string, options?: RequestInit) {
  const token = loadSpotifyToken();
  if (!token) throw new Error("Not authenticated with Spotify");

  const res = await fetch(`https://api.spotify.com/v1${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (res.status === 401) {
    accessToken = null;
    localStorage.removeItem("spotify_token");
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
      id: p.id,
      name: p.name,
      imageUrl: (p.images as { url: string }[])?.[0]?.url ?? "",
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
  await spotifyFetch("/me/player/pause", { method: "PUT" });
}

export async function resumePlayback() {
  await spotifyFetch("/me/player/play", { method: "PUT" });
}
