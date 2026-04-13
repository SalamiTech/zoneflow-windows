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

export const ALL_BADGES: Badge[] = [
  // Milestones
  { id: "first-session", name: "First Step", description: "Complete your first focus session", icon: "🎯", category: "milestones", requirement: 1, earned: false },
  { id: "ten-sessions", name: "Getting Started", description: "Complete 10 focus sessions", icon: "🔥", category: "milestones", requirement: 10, earned: false },
  { id: "fifty-sessions", name: "Dedicated", description: "Complete 50 focus sessions", icon: "💪", category: "milestones", requirement: 50, earned: false },
  { id: "hundred-sessions", name: "Centurion", description: "Complete 100 focus sessions", icon: "🏆", category: "milestones", requirement: 100, earned: false },
  // Streaks
  { id: "streak-3", name: "Warming Up", description: "Maintain a 3-day streak", icon: "📈", category: "streaks", requirement: 3, earned: false },
  { id: "streak-7", name: "Week Warrior", description: "Maintain a 7-day streak", icon: "⚡", category: "streaks", requirement: 7, earned: false },
  { id: "streak-14", name: "Fortnight Focus", description: "Maintain a 14-day streak", icon: "🌟", category: "streaks", requirement: 14, earned: false },
  { id: "streak-30", name: "Monthly Master", description: "Maintain a 30-day streak", icon: "👑", category: "streaks", requirement: 30, earned: false },
  // Time
  { id: "hour-1", name: "First Hour", description: "Accumulate 1 hour of focus time", icon: "⏱️", category: "time", requirement: 60, earned: false },
  { id: "hour-10", name: "Time Investor", description: "Accumulate 10 hours of focus time", icon: "⏰", category: "time", requirement: 600, earned: false },
  { id: "hour-50", name: "Deep Diver", description: "Accumulate 50 hours of focus time", icon: "🏊", category: "time", requirement: 3000, earned: false },
  { id: "hour-100", name: "Century Club", description: "Accumulate 100 hours of focus time", icon: "💎", category: "time", requirement: 6000, earned: false },
  // Quality
  { id: "score-80", name: "Quality Focus", description: "Achieve a focus score of 80+", icon: "✨", category: "quality", requirement: 80, earned: false },
  { id: "score-90", name: "Elite Focus", description: "Achieve a focus score of 90+", icon: "🌠", category: "quality", requirement: 90, earned: false },
  { id: "score-95", name: "Laser Focus", description: "Achieve a focus score of 95+", icon: "💫", category: "quality", requirement: 95, earned: false },
  { id: "perfect-day", name: "Perfect Day", description: "Complete all daily challenges", icon: "🎖️", category: "quality", requirement: 1, earned: false },
  // Special
  { id: "night-owl", name: "Night Owl", description: "Complete a session after midnight", icon: "🦉", category: "special", requirement: 1, earned: false },
  { id: "early-bird", name: "Early Bird", description: "Complete a session before 6 AM", icon: "🐦", category: "special", requirement: 1, earned: false },
  { id: "room-host", name: "Room Host", description: "Host your first focus room", icon: "🏠", category: "special", requirement: 1, earned: false },
  { id: "supporter", name: "Supporter", description: "Support ZoneFlow development", icon: "❤️", category: "special", requirement: 1, earned: false },
];

export const DAILY_CHALLENGE_POOL: Omit<Challenge, "progress" | "completed">[] = [
  { id: "dc-4-sessions", title: "Four Pomodoros", description: "Complete 4 focus sessions", type: "daily", target: 4 },
  { id: "dc-2-hours", title: "Two-Hour Focus", description: "Accumulate 2 hours of focus time", type: "daily", target: 120 },
  { id: "dc-no-skip", title: "No Skipping", description: "Complete 3 sessions without skipping", type: "daily", target: 3 },
  { id: "dc-5-tasks", title: "Task Crusher", description: "Complete 5 tasks", type: "daily", target: 5 },
  { id: "dc-score-80", title: "Quality Time", description: "Maintain a focus score above 80", type: "daily", target: 80 },
  { id: "dc-early", title: "Early Start", description: "Start a session before 9 AM", type: "daily", target: 1 },
];

export const WEEKLY_CHALLENGE_POOL: Omit<Challenge, "progress" | "completed">[] = [
  { id: "wc-20-sessions", title: "Weekly Warrior", description: "Complete 20 sessions this week", type: "weekly", target: 20 },
  { id: "wc-10-hours", title: "Deep Week", description: "Accumulate 10 hours of focus time", type: "weekly", target: 600 },
  { id: "wc-5-day-streak", title: "Consistency", description: "Focus at least once each weekday", type: "weekly", target: 5 },
  { id: "wc-25-tasks", title: "Task Marathon", description: "Complete 25 tasks this week", type: "weekly", target: 25 },
];

export const AMBIENT_SOUNDS = [
  { id: "rain", name: "Rain", icon: "🌧️" },
  { id: "thunder", name: "Thunderstorm", icon: "⛈️" },
  { id: "coffee", name: "Coffee Shop", icon: "☕" },
  { id: "forest", name: "Forest", icon: "🌲" },
  { id: "ocean", name: "Ocean", icon: "🌊" },
  { id: "white-noise", name: "White Noise", icon: "📻" },
  { id: "brown-noise", name: "Brown Noise", icon: "🔊" },
  { id: "pink-noise", name: "Pink Noise", icon: "🎵" },
] as const;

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
