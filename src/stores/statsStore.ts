import { create } from "zustand";
import type { DailyStats, FocusScoreBreakdown, Badge, Challenge } from "../types";
import { supabase } from "../services/supabase";
import { useAuthStore } from "./authStore";
import { ALL_BADGES, DAILY_CHALLENGE_POOL, WEEKLY_CHALLENGE_POOL } from "../lib/constants";
import { format, subDays } from "date-fns";

interface StatsStoreState {
  dailyStats: DailyStats[];
  currentStreak: number;
  longestStreak: number;
  totalFocusMinutes: number;
  totalSessions: number;
  completedSessions: number;
  cancelledSessions: number;
  focusScore: FocusScoreBreakdown;
  scoreTrend: "rising" | "stable" | "falling";
  previousScore: number;
  badges: Badge[];
  dailyChallenges: Challenge[];
  weeklyChallenges: Challenge[];
  challengeDate: string;
  challengeWeek: number;
  deepFocusStreak: number;
  lastSessionScore: number;
  loading: boolean;

  fetchStats: () => Promise<void>;
  recordSession: (mode: string, durationSeconds: number, workspaceId?: string | null) => Promise<void>;
  calculateFocusScore: () => FocusScoreBreakdown;
  checkBadges: () => void;
  generateDailyChallenges: () => void;
  generateWeeklyChallenges: () => void;
  getLast7Days: () => { date: string; sessions: number; focusMinutes: number }[];
  getWeakestFactor: () => string;
}

const BADGES_KEY = "zoneflow-badges";

function loadBadges(): Badge[] {
  let earned: Record<string, string> = {};
  try {
    earned = JSON.parse(localStorage.getItem(BADGES_KEY) ?? "{}");
  } catch { /* ignore */ }
  return ALL_BADGES.map((b) =>
    earned[b.id] ? { ...b, earned: true, earned_at: earned[b.id] } : { ...b }
  );
}

/** DB enum timer_mode is focus | break | long_break. */
function toDbTimerMode(mode: string): string {
  return mode === "longBreak" ? "long_break" : mode;
}

const SESSION_OUTBOX_KEY = "zoneflow-session-outbox";

interface SessionRow {
  id: string;
  user_id: string;
  workspace_id: string | null;
  mode: string;
  status: "completed";
  duration: number;
  elapsed: number;
  started_at: string;
  ended_at: string;
}

function loadOutbox(): SessionRow[] {
  try {
    return JSON.parse(localStorage.getItem(SESSION_OUTBOX_KEY) ?? "[]") as SessionRow[];
  } catch {
    return [];
  }
}

/**
 * Uploads queued sessions for `userId`. Client ids + ignoreDuplicates make retries
 * safe, so the server stats trigger counts each session once.
 */
export async function flushSessionOutbox(userId: string): Promise<void> {
  const mine = loadOutbox().filter((row) => row.user_id === userId);
  if (mine.length === 0) return;
  const { error } = await supabase
    .from("focus_sessions")
    .upsert(mine, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw error;
  const sent = new Set(mine.map((row) => row.id));
  localStorage.setItem(
    SESSION_OUTBOX_KEY,
    JSON.stringify(loadOutbox().filter((row) => !sent.has(row.id)))
  );
}

/** Points queued sessions at adopted workspace ids (see sync first-run dedupe). */
export function remapOutboxWorkspaces(remap: Record<string, string>) {
  const outbox = loadOutbox().map((row) =>
    row.workspace_id && remap[row.workspace_id] ? { ...row, workspace_id: remap[row.workspace_id] } : row
  );
  localStorage.setItem(SESSION_OUTBOX_KEY, JSON.stringify(outbox));
}

export function clearSessionOutbox() {
  localStorage.removeItem(SESSION_OUTBOX_KEY);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const useStatsStore = create<StatsStoreState>((set, get) => ({
  dailyStats: [],
  currentStreak: 0,
  longestStreak: 0,
  totalFocusMinutes: 0,
  totalSessions: 0,
  completedSessions: 0,
  cancelledSessions: 0,
  focusScore: { completion: 0, consistency: 0, quality: 0, streak: 0, breaks: 0, total: 0 },
  scoreTrend: "stable",
  previousScore: 0,
  badges: loadBadges(),
  dailyChallenges: [],
  weeklyChallenges: [],
  challengeDate: "",
  challengeWeek: 0,
  deepFocusStreak: 0,
  lastSessionScore: 0,
  loading: false,

  fetchStats: async () => {
    const user = useAuthStore.getState().user;
    if (!user) return;
    set({ loading: true });

    const [statsResult, profileResult, sessionsResult] = await Promise.all([
      supabase
        .from("daily_stats")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: false })
        .limit(90),
      supabase
        .from("profiles")
        .select("current_streak, longest_streak, total_focus_minutes, total_sessions, focus_score")
        .eq("id", user.id)
        .single(),
      supabase
        .from("focus_sessions")
        .select("status")
        .eq("user_id", user.id)
        .eq("mode", "focus"),
    ]);

    const dailyStats = (statsResult.data ?? []) as DailyStats[];
    const sessions = sessionsResult.data ?? [];
    const completedSessions = sessions.filter((s: { status: string }) => s.status === "completed").length;
    const cancelledSessions = sessions.filter((s: { status: string }) => s.status === "cancelled").length;

    // The stored streak is only updated when a session is recorded, so it goes stale:
    // show 0 if the last active day is before yesterday.
    const yesterday = format(subDays(new Date(), 1), "yyyy-MM-dd");
    const lastActiveDay = dailyStats.find((s) => s.sessions > 0)?.date;
    const streakIsLive = !!lastActiveDay && lastActiveDay >= yesterday;

    set({
      dailyStats,
      currentStreak: streakIsLive ? profileResult.data?.current_streak ?? 0 : 0,
      longestStreak: profileResult.data?.longest_streak ?? 0,
      totalFocusMinutes: profileResult.data?.total_focus_minutes ?? 0,
      totalSessions: profileResult.data?.total_sessions ?? 0,
      completedSessions,
      cancelledSessions,
      loading: false,
    });

    const previousScore = get().focusScore.total;
    const score = get().calculateFocusScore();
    const diff = score.total - previousScore;
    const trend = diff > 3 ? "rising" : diff < -3 ? "falling" : "stable";

    set({ focusScore: score, scoreTrend: trend, previousScore });
    get().checkBadges();
    get().generateDailyChallenges();
    get().generateWeeklyChallenges();
  },

  recordSession: async (mode, durationSeconds, workspaceId) => {
    const user = useAuthStore.getState().user;
    if (!user || mode !== "focus") return;

    // Only the session row is written; a DB trigger updates daily_stats and profile totals.
    // Queued first so a session finished offline uploads on a later sync.
    const row: SessionRow = {
      id: crypto.randomUUID(),
      user_id: user.id,
      workspace_id: workspaceId ?? null,
      mode: toDbTimerMode(mode),
      status: "completed",
      duration: durationSeconds,
      elapsed: durationSeconds,
      started_at: new Date(Date.now() - durationSeconds * 1000).toISOString(),
      ended_at: new Date().toISOString(),
    };
    localStorage.setItem(SESSION_OUTBOX_KEY, JSON.stringify([...loadOutbox(), row]));
    try {
      await flushSessionOutbox(user.id);
    } catch (e) {
      console.warn("[sync] session upload deferred:", e);
    }
    useAuthStore.getState().fetchProfile();

    // Check time-of-day badges
    const hour = new Date().getHours();
    if (hour >= 22 || hour < 7) {
      const badgeId = hour >= 22 ? "night_owl" : "early_bird";
      const { badges } = get();
      const updated = badges.map((b) =>
        b.id === badgeId && !b.earned
          ? { ...b, earned: true, earned_at: new Date().toISOString() }
          : b
      );
      set({ badges: updated });
    }

    await get().fetchStats();
  },

  // Exact match of FocusScoreEngine.swift algorithm
  calculateFocusScore: () => {
    const { dailyStats, currentStreak, completedSessions, cancelledSessions, totalSessions } = get();

    // 1. Completion Rate (25%) — completed / (completed + cancelled)
    let completionRate: number;
    if (completedSessions + cancelledSessions === 0) {
      completionRate = 50; // Default for new users
    } else {
      completionRate = clamp((completedSessions * 100) / (completedSessions + cancelledSessions), 0, 100);
    }

    // 2. Consistency (25%) — days with 1+ sessions in last 14 days
    const last14Days = new Set<string>();
    for (let i = 0; i < 14; i++) {
      last14Days.add(format(subDays(new Date(), i), "yyyy-MM-dd"));
    }
    const activeDays = dailyStats.filter((s) => last14Days.has(s.date) && s.sessions > 0).length;
    const consistency = clamp((activeDays * 100) / 14, 0, 100);

    // 3. Session Quality (20%) — average focus score from recent sessions, default 70 for new users
    const recentWithScores = dailyStats.slice(0, 20).filter((s) => s.focus_score > 0);
    let quality: number;
    if (recentWithScores.length === 0) {
      quality = totalSessions > 0 ? 70 : 0;
    } else {
      quality = clamp(
        recentWithScores.reduce((sum, s) => sum + s.focus_score, 0) / recentWithScores.length,
        0,
        100
      );
    }

    // 4. Streak Bonus (15%) — tiered based on streak length
    let streakBonus: number;
    if (currentStreak >= 31) streakBonus = 100;
    else if (currentStreak >= 15) streakBonus = 90;
    else if (currentStreak >= 8) streakBonus = 75;
    else if (currentStreak >= 4) streakBonus = 55;
    else if (currentStreak >= 1) streakBonus = 30;
    else streakBonus = 0;

    // 5. Break Compliance (15%) — default 80 if no break data
    const breakCompliance = 80; // Tracked per-session on macOS; default here

    // Weighted total
    const total = clamp(
      Math.round(
        (completionRate * 25 + consistency * 25 + quality * 20 + streakBonus * 15 + breakCompliance * 15) / 100
      ),
      0,
      100
    );

    return {
      completion: Math.round(completionRate),
      consistency: Math.round(consistency),
      quality: Math.round(quality),
      streak: Math.round(streakBonus),
      breaks: Math.round(breakCompliance),
      total,
    };
  },

  getWeakestFactor: () => {
    const { focusScore } = get();
    const factors = [
      { name: "completion", value: focusScore.completion },
      { name: "consistency", value: focusScore.consistency },
      { name: "quality", value: focusScore.quality },
      { name: "streak", value: focusScore.streak },
      { name: "breaks", value: focusScore.breaks },
    ];
    factors.sort((a, b) => a.value - b.value);
    return factors[0].name;
  },

  checkBadges: () => {
    const { totalSessions, currentStreak, totalFocusMinutes, badges, deepFocusStreak, lastSessionScore } = get();
    const updated = badges.map((b) => {
      if (b.earned) return b;
      let earned = false;

      switch (b.id) {
        // Milestones
        case "first_focus": earned = totalSessions >= 1; break;
        case "ten_sessions": earned = totalSessions >= 10; break;
        case "fifty_sessions": earned = totalSessions >= 50; break;
        case "hundred_sessions": earned = totalSessions >= 100; break;
        case "five_hundred_sessions": earned = totalSessions >= 500; break;
        // Streaks
        case "streak_3": earned = currentStreak >= 3; break;
        case "streak_7": earned = currentStreak >= 7; break;
        case "streak_14": earned = currentStreak >= 14; break;
        case "streak_30": earned = currentStreak >= 30; break;
        case "streak_100": earned = currentStreak >= 100; break;
        // Time (minutes)
        case "hour_1": earned = totalFocusMinutes >= 60; break;
        case "hour_10": earned = totalFocusMinutes >= 600; break;
        case "hour_50": earned = totalFocusMinutes >= 3000; break;
        case "hour_100": earned = totalFocusMinutes >= 6000; break;
        // Quality
        case "perfect_score": earned = lastSessionScore >= 100; break;
        case "deep_focus_5": earned = deepFocusStreak >= 5; break;
        case "deep_focus_10": earned = deepFocusStreak >= 10; break;
        // Special (time-of-day badges handled in recordSession)
        case "task_crusher": {
          const today = format(new Date(), "yyyy-MM-dd");
          const todayStats = get().dailyStats.find((s) => s.date === today);
          earned = (todayStats?.tasks_done ?? 0) >= 10;
          break;
        }
        case "all_badges": {
          const otherBadges = badges.filter((ob) => ob.id !== "all_badges");
          earned = otherBadges.every((ob) => ob.earned);
          break;
        }
        default: break;
      }

      return earned ? { ...b, earned: true, earned_at: new Date().toISOString() } : b;
    });
    set({ badges: updated });
  },

  generateDailyChallenges: () => {
    const today = format(new Date(), "yyyy-MM-dd");
    const { challengeDate, dailyChallenges } = get();
    if (challengeDate === today && dailyChallenges.length > 0) return;

    const shuffled = [...DAILY_CHALLENGE_POOL].sort(() => Math.random() - 0.5);
    set({
      dailyChallenges: shuffled.slice(0, 3).map((c) => ({ ...c, progress: 0, completed: false })),
      challengeDate: today,
    });
  },

  generateWeeklyChallenges: () => {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay() + 1); // Monday
    const weekNum = Math.floor(weekStart.getTime() / (7 * 24 * 60 * 60 * 1000));

    const { challengeWeek, weeklyChallenges } = get();
    if (challengeWeek === weekNum && weeklyChallenges.length > 0) return;

    const shuffled = [...WEEKLY_CHALLENGE_POOL].sort(() => Math.random() - 0.5);
    set({
      weeklyChallenges: shuffled.slice(0, 2).map((c) => ({ ...c, progress: 0, completed: false })),
      challengeWeek: weekNum,
    });
  },

  getLast7Days: () => {
    const { dailyStats } = get();
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = format(subDays(new Date(), i), "yyyy-MM-dd");
      const stat = dailyStats.find((s) => s.date === date);
      days.push({
        date,
        sessions: stat?.sessions ?? 0,
        focusMinutes: stat?.focus_minutes ?? 0,
      });
    }
    return days;
  },
}));

// Persist earned badges (id -> earned_at)
useStatsStore.subscribe((s, prev) => {
  if (s.badges === prev.badges) return;
  const earned = Object.fromEntries(
    s.badges.filter((b) => b.earned).map((b) => [b.id, b.earned_at ?? new Date().toISOString()])
  );
  localStorage.setItem(BADGES_KEY, JSON.stringify(earned));
});
