import type { TimerPreset, Badge, Challenge } from "../types";

export const SUPABASE_URL = "https://aexkudlfzcinlvrpzgmn.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFleGt1ZGxmemNpbmx2cnB6Z21uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDIyNTk3NDQsImV4cCI6MjA1NzgzNTc0NH0.HmAWoSIuYFPHf0v62tv-n-zO0RhwfBPcuLHn2Mq6GFY";

export const DEFAULT_FOCUS_DURATION = 25 * 60;
export const DEFAULT_BREAK_DURATION = 5 * 60;
export const DEFAULT_LONG_BREAK_DURATION = 15 * 60;
export const DEFAULT_SESSIONS_BEFORE_LONG_BREAK = 4;

export const FOCUS_DURATION_OPTIONS = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 90, 120];
export const BREAK_DURATION_OPTIONS = [3, 5, 7, 10, 15, 20];
export const LONG_BREAK_DURATION_OPTIONS = [10, 15, 20, 25, 30, 45, 60];

export const TIMER_PRESETS: TimerPreset[] = [
  { name: "Classic", focus: 25 * 60, break: 5 * 60, longBreak: 15 * 60 },
  { name: "Deep Work", focus: 50 * 60, break: 10 * 60, longBreak: 20 * 60 },
  { name: "Sprint", focus: 15 * 60, break: 3 * 60, longBreak: 10 * 60 },
  { name: "Extended", focus: 45 * 60, break: 10 * 60, longBreak: 30 * 60 },
];

// Matches BadgeService.swift — 24 badges across 5 categories
export const ALL_BADGES: Badge[] = [
  // Milestones (session count)
  { id: "first_focus", name: "First Focus", description: "Complete your first focus session", icon: "🔥", category: "milestones", requirement: 1, earned: false },
  { id: "ten_sessions", name: "Getting Serious", description: "Complete 10 focus sessions", icon: "🔥", category: "milestones", requirement: 10, earned: false },
  { id: "fifty_sessions", name: "Focus Warrior", description: "Complete 50 focus sessions", icon: "🛡️", category: "milestones", requirement: 50, earned: false },
  { id: "hundred_sessions", name: "Centurion", description: "Complete 100 focus sessions", icon: "⭐", category: "milestones", requirement: 100, earned: false },
  { id: "five_hundred_sessions", name: "Focus Legend", description: "Complete 500 focus sessions", icon: "👑", category: "milestones", requirement: 500, earned: false },
  // Streaks (consecutive days)
  { id: "streak_3", name: "Streak Starter", description: "Maintain a 3-day streak", icon: "⚡", category: "streaks", requirement: 3, earned: false },
  { id: "streak_7", name: "Week Warrior", description: "Maintain a 7-day streak", icon: "⚡", category: "streaks", requirement: 7, earned: false },
  { id: "streak_14", name: "Two-Week Titan", description: "Maintain a 14-day streak", icon: "⚡", category: "streaks", requirement: 14, earned: false },
  { id: "streak_30", name: "Monthly Master", description: "Maintain a 30-day streak", icon: "⚡", category: "streaks", requirement: 30, earned: false },
  { id: "streak_100", name: "Unstoppable", description: "Maintain a 100-day streak", icon: "🏆", category: "streaks", requirement: 100, earned: false },
  // Focus time (minutes)
  { id: "hour_1", name: "First Hour", description: "Accumulate 1 hour of focus time", icon: "🕐", category: "time", requirement: 60, earned: false },
  { id: "hour_10", name: "Deep Diver", description: "Accumulate 10 hours of focus time", icon: "🕐", category: "time", requirement: 600, earned: false },
  { id: "hour_50", name: "Time Lord", description: "Accumulate 50 hours of focus time", icon: "⏳", category: "time", requirement: 3000, earned: false },
  { id: "hour_100", name: "Century Club", description: "Accumulate 100 hours of focus time", icon: "⏳", category: "time", requirement: 6000, earned: false },
  // Quality
  { id: "perfect_score", name: "Laser Focus", description: "Achieve a perfect 100 focus score in a session", icon: "🎯", category: "quality", requirement: 100, earned: false },
  { id: "deep_focus_5", name: "Deep Focus Chain", description: "5 consecutive sessions with 80+ focus score", icon: "🔥", category: "quality", requirement: 5, earned: false },
  { id: "deep_focus_10", name: "Zen Master", description: "10 consecutive sessions with 80+ focus score", icon: "🧠", category: "quality", requirement: 10, earned: false },
  // Special
  { id: "night_owl", name: "Night Owl", description: "Complete a session after 10 PM", icon: "🦉", category: "special", requirement: 1, earned: false },
  { id: "early_bird", name: "Early Bird", description: "Complete a session before 7 AM", icon: "🌅", category: "special", requirement: 1, earned: false },
  { id: "task_crusher", name: "Task Crusher", description: "Complete 10 tasks in one day", icon: "✅", category: "special", requirement: 10, earned: false },
  { id: "room_host", name: "Room Host", description: "Host your first focus room", icon: "🏠", category: "special", requirement: 1, earned: false },
  { id: "room_mvp", name: "Room MVP", description: "Be the most focused in a group session", icon: "🏅", category: "special", requirement: 1, earned: false },
  { id: "supporter", name: "Supporter", description: "Support ZoneFlow development", icon: "❤️", category: "special", requirement: 1, earned: false },
  { id: "all_badges", name: "Completionist", description: "Earn every other badge", icon: "💎", category: "special", requirement: 1, earned: false },
];

// Matches ChallengeService.swift — 8 daily templates, pick 3
export const DAILY_CHALLENGE_POOL: Omit<Challenge, "progress" | "completed">[] = [
  { id: "daily_4_sessions", title: "Four Deep", description: "Complete 4 focus sessions", type: "daily", target: 4 },
  { id: "daily_6_sessions", title: "Marathon Mode", description: "Complete 6 focus sessions", type: "daily", target: 6 },
  { id: "daily_60_min", title: "Hour Power", description: "Accumulate 60 minutes of focus time", type: "daily", target: 60 },
  { id: "daily_120_min", title: "Deep Work Block", description: "Accumulate 120 minutes of focus time", type: "daily", target: 120 },
  { id: "daily_5_tasks", title: "Task Slayer", description: "Complete 5 tasks", type: "daily", target: 5 },
  { id: "daily_3_perfect", title: "Hat Trick", description: "3 sessions with 80+ focus score", type: "daily", target: 3 },
  { id: "daily_no_distractions", title: "Zero Distractions", description: "1 session with 100 focus score", type: "daily", target: 1 },
  { id: "daily_morning", title: "Early Riser", description: "Start a session before 9 AM", type: "daily", target: 1 },
];

// Matches ChallengeService.swift — 6 weekly templates, pick 2
export const WEEKLY_CHALLENGE_POOL: Omit<Challenge, "progress" | "completed">[] = [
  { id: "weekly_20_sessions", title: "Twenty Strong", description: "Complete 20 sessions this week", type: "weekly", target: 20 },
  { id: "weekly_5_hours", title: "Five-Hour Focus", description: "Accumulate 5 hours of focus time", type: "weekly", target: 300 },
  { id: "weekly_10_hours", title: "Double Digits", description: "Accumulate 10 hours of focus time", type: "weekly", target: 600 },
  { id: "weekly_streak_5", title: "Weekday Warrior", description: "Focus at least once each weekday", type: "weekly", target: 5 },
  { id: "weekly_streak_7", title: "Perfect Week", description: "Focus every day this week", type: "weekly", target: 7 },
  { id: "weekly_25_tasks", title: "Productivity Machine", description: "Complete 25 tasks this week", type: "weekly", target: 25 },
];

// Matches AmbientSoundscapeService.swift — 8 sounds with matching colors
export const AMBIENT_SOUNDS = [
  { id: "rain", name: "Rain", icon: "🌧️", color: "#54A0FF" },
  { id: "thunder", name: "Thunderstorm", icon: "⛈️", color: "#6C5CE7" },
  { id: "coffee", name: "Coffee Shop", icon: "☕", color: "#FF9F43" },
  { id: "forest", name: "Forest", icon: "🌲", color: "#40FFB0" },
  { id: "ocean", name: "Ocean Waves", icon: "🌊", color: "#0ABDE3" },
  { id: "white-noise", name: "White Noise", icon: "📻", color: "#FFFFFF" },
  { id: "brown-noise", name: "Brown Noise", icon: "🔊", color: "#C77DFF" },
  { id: "pink-noise", name: "Pink Noise", icon: "🎵", color: "#FF6B6B" },
] as const;

// Focus Score labels (matches FocusScoreEngine.swift)
export const FOCUS_SCORE_LABELS: Record<string, { min: number; label: string }> = {
  exceptional: { min: 90, label: "Exceptional" },
  excellent: { min: 80, label: "Excellent" },
  great: { min: 70, label: "Great" },
  good: { min: 60, label: "Good" },
  building: { min: 50, label: "Building" },
  developing: { min: 30, label: "Developing" },
  starting: { min: 0, label: "Getting Started" },
};

export function getScoreLabel(score: number): string {
  if (score >= 90) return "Exceptional";
  if (score >= 80) return "Excellent";
  if (score >= 70) return "Great";
  if (score >= 60) return "Good";
  if (score >= 50) return "Building";
  if (score >= 30) return "Developing";
  return "Getting Started";
}

// Personalized tips (matches FocusScoreEngine.swift)
export function getScoreTip(weakest: string): string {
  switch (weakest) {
    case "completion": return "Try shorter sessions to build your completion rate.";
    case "consistency": return "Focus every day, even if it's just one session.";
    case "quality": return "Close distracting apps before starting a session.";
    case "streak": return "Keep your daily streak going — consistency compounds.";
    case "breaks": return "Take your breaks! They recharge your focus.";
    default: return "Keep going — every session counts.";
  }
}

export const SIDEBAR_ITEMS = [
  { section: "FOCUS", items: [{ id: "timer" as const, label: "Timer", shortcut: "Ctrl+1" }] },
  {
    section: "PRODUCTIVITY",
    items: [
      { id: "tasks" as const, label: "Tasks", shortcut: "Ctrl+2" },
      { id: "ideas" as const, label: "Ideas", shortcut: "Ctrl+3" },
    ],
  },
  {
    section: "PROGRESS",
    items: [
      { id: "stats" as const, label: "Statistics", shortcut: "Ctrl+4" },
      { id: "focusScore" as const, label: "Focus Score", shortcut: "Ctrl+5" },
      { id: "badges" as const, label: "Badges", shortcut: "" },
    ],
  },
  {
    section: "SOCIAL",
    items: [{ id: "rooms" as const, label: "Focus Rooms", shortcut: "Ctrl+6" }],
  },
  {
    section: "CONFIGURATION",
    items: [{ id: "settings" as const, label: "Settings", shortcut: "" }],
  },
] as const;
