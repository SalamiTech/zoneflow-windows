// Timer
export type TimerState = "idle" | "running" | "paused";
export type TimerMode = "focus" | "break" | "longBreak";
export type SessionStatus = "running" | "paused" | "completed" | "cancelled";

export interface TimerPreset {
  name: string;
  focus: number;
  break: number;
  longBreak: number;
}

// Workspace
export interface Workspace {
  id: string;
  user_id: string;
  name: string;
  color_hex: string;
  icon: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// Task
export interface Task {
  id: string;
  user_id: string;
  workspace_id: string | null;
  text: string;
  is_done: boolean;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// Focus Session
export interface FocusSession {
  id: string;
  user_id: string;
  workspace_id: string | null;
  room_id: string | null;
  mode: TimerMode;
  status: SessionStatus;
  duration: number;
  elapsed: number;
  started_at: string;
  ended_at: string | null;
  created_at: string;
}

// Daily Stats
export interface DailyStats {
  id: string;
  user_id: string;
  date: string;
  sessions: number;
  focus_minutes: number;
  tasks_done: number;
  focus_score: number;
  created_at: string;
  updated_at: string;
}

// Profile
export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  tier: "free" | "pro" | "team";
  focus_score: number;
  current_streak: number;
  longest_streak: number;
  total_focus_minutes: number;
  total_sessions: number;
  timezone: string;
  focus_duration: number;
  break_duration: number;
  long_break_duration: number;
  sessions_before_long_break: number;
  sound_enabled: boolean;
  theme: "system" | "light" | "dark";
  created_at: string;
  updated_at: string;
}

// Focus Room
export interface FocusRoom {
  id: string;
  host_id: string;
  code: string;
  name: string;
  status: "waiting" | "active" | "finished";
  max_members: number;
  focus_duration: number;
  break_duration: number;
  auto_cycle: boolean;
  current_mode: TimerMode;
  timer_started_at: string | null;
  timer_remaining: number | null;
  created_at: string;
  ended_at: string | null;
}

export interface RoomMember {
  id: string;
  room_id: string;
  user_id: string;
  joined_at: string;
  left_at: string | null;
  is_active: boolean;
  profile?: Profile;
}

export type RoomSpotifyAction =
  | "snapshot"
  | "play"
  | "pause"
  | "skip"
  | "playlist"
  | "test";

export interface RoomSpotifySignal {
  action: RoomSpotifyAction;
  byUserId: string;
  sentAt: string;
  nonce: number;
  playlistUri?: string;
  track?: SpotifyTrack | null;
}

// Idea (Quick Capture)
export interface Idea {
  id: string;
  user_id: string;
  text: string;
  /** DB timer_mode the idea was captured in. */
  mode: "focus" | "break" | "long_break";
  workspace_id: string | null;
  created_at: string;
}

// Badge
export type BadgeCategory = "milestones" | "streaks" | "time" | "quality" | "special";

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: BadgeCategory;
  requirement: number;
  earned: boolean;
  earned_at?: string;
}

// Challenge
export interface Challenge {
  id: string;
  title: string;
  description: string;
  type: "daily" | "weekly";
  target: number;
  progress: number;
  completed: boolean;
}

// Focus Score
export interface FocusScoreBreakdown {
  completion: number;
  consistency: number;
  quality: number;
  streak: number;
  breaks: number;
  total: number;
}

// Sidebar Navigation
export type SidebarTab =
  | "timer"
  | "tasks"
  | "ideas"
  | "stats"
  | "focusScore"
  | "badges"
  | "rooms"
  | "settings";

// Settings
export interface AppSettings {
  theme: "system" | "light" | "dark";
  focusDuration: number;
  breakDuration: number;
  longBreakDuration: number;
  sessionsBeforeLongBreak: number;
  soundEnabled: boolean;
  autoStartBreak: boolean;
  autoStartFocus: boolean;
  showSystemTray: boolean;
  autoStartOnLogin: boolean;
  spotifyEnabled: boolean;
  spotifyClientId: string;
  spotifyDefaultPlaylistUri: string;
  discordEnabled: boolean;
  calendarEnabled: boolean;
  calendarAccessGranted: boolean;
  calendarProvider: "google" | "outlook" | "local";
  calendarName: string;
  calendarAccessToken: string;
  ambientSoundEnabled: boolean;
  ambientSound: string;
  ambientVolume: number;
  focusShieldEnabled: boolean;
  shieldDistractionTracking: boolean;
  shieldBreakEnforcement: boolean;
  shieldFocusGate: boolean;
  shieldStrictMode: boolean;
  notionToken: string;
  notionDatabaseId: string;
  githubToken: string;
  githubIssueUrl: string;
  linearToken: string;
  linearIssueUrl: string;
}

export type AlertSource = "manual" | "calendar";

export interface Alert {
  id: string;
  title: string;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  enabled: boolean;
  source: AlertSource;
  scheduledDate?: string;
  externalId?: string;
  /** Preserved from the server row (macOS uses SF Symbol names). */
  icon?: string;
  createdAt: string;
}

// Spotify
export interface SpotifyTrack {
  name: string;
  artist: string;
  album: string;
  albumArt: string;
  isPlaying: boolean;
  progress: number;
  duration: number;
}

export interface SpotifyPlaylist {
  id: string;
  name: string;
  imageUrl: string;
}

// Group Session Stats
export interface GroupSessionStats {
  totalFocusMinutes: number;
  totalSessions: number;
  members: MemberSessionStats[];
  mvpUserId: string | null;
}

export interface MemberSessionStats {
  userId: string;
  displayName: string;
  focusMinutes: number;
  sessions: number;
  score: number;
}
