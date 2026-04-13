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
  focusScore: FocusScoreBreakdown;
  badges: Badge[];
  dailyChallenges: Challenge[];
  weeklyChallenges: Challenge[];
  loading: boolean;

  fetchStats: () => Promise<void>;
  recordSession: (mode: string, durationSeconds: number, workspaceId?: string | null) => Promise<void>;
  calculateFocusScore: () => FocusScoreBreakdown;
  checkBadges: () => void;
  generateDailyChallenges: () => void;
  generateWeeklyChallenges: () => void;
  getLast7Days: () => { date: string; sessions: number; focusMinutes: number }[];
}

export const useStatsStore = create<StatsStoreState>((set, get) => ({
  dailyStats: [],
  currentStreak: 0,
  longestStreak: 0,
  totalFocusMinutes: 0,
  totalSessions: 0,
  focusScore: { completion: 0, consistency: 0, quality: 0, streak: 0, breaks: 0, total: 0 },
  badges: ALL_BADGES.map((b) => ({ ...b })),
  dailyChallenges: [],
  weeklyChallenges: [],
  loading: false,

  fetchStats: async () => {
    const user = useAuthStore.getState().user;
    if (!user) return;
    set({ loading: true });

    const { data: stats } = await supabase
      .from("daily_stats")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .limit(90);

    const { data: profile } = await supabase
      .from("profiles")
      .select("current_streak, longest_streak, total_focus_minutes, total_sessions, focus_score")
      .eq("id", user.id)
      .single();

    const dailyStats = (stats ?? []) as DailyStats[];

    set({
      dailyStats,
      currentStreak: profile?.current_streak ?? 0,
      longestStreak: profile?.longest_streak ?? 0,
      totalFocusMinutes: profile?.total_focus_minutes ?? 0,
      totalSessions: profile?.total_sessions ?? 0,
      loading: false,
    });

    const score = get().calculateFocusScore();
    set({ focusScore: score });
    get().checkBadges();
    get().generateDailyChallenges();
    get().generateWeeklyChallenges();
  },

  recordSession: async (mode, durationSeconds, workspaceId) => {
    const user = useAuthStore.getState().user;
    if (!user || mode !== "focus") return;

    const today = format(new Date(), "yyyy-MM-dd");
    const focusMinutes = Math.round(durationSeconds / 60);

    // Upsert daily stats
    const { data: existing } = await supabase
      .from("daily_stats")
      .select("*")
      .eq("user_id", user.id)
      .eq("date", today)
      .single();

    if (existing) {
      await supabase.from("daily_stats").update({
        sessions: existing.sessions + 1,
        focus_minutes: existing.focus_minutes + focusMinutes,
      }).eq("id", existing.id);
    } else {
      await supabase.from("daily_stats").insert({
        user_id: user.id,
        date: today,
        sessions: 1,
        focus_minutes: focusMinutes,
        tasks_done: 0,
        focus_score: 0,
      });
    }

    // Log session
    await supabase.from("focus_sessions").insert({
      user_id: user.id,
      workspace_id: workspaceId ?? null,
      mode: "focus",
      status: "completed",
      duration: durationSeconds,
      elapsed: durationSeconds,
      started_at: new Date(Date.now() - durationSeconds * 1000).toISOString(),
      ended_at: new Date().toISOString(),
    });

    // Update profile totals
    const profile = useAuthStore.getState().profile;
    if (profile) {
      await supabase.from("profiles").update({
        total_sessions: profile.total_sessions + 1,
        total_focus_minutes: profile.total_focus_minutes + focusMinutes,
      }).eq("id", user.id);
      useAuthStore.getState().fetchProfile();
    }

    await get().fetchStats();
  },

  calculateFocusScore: () => {
    const { dailyStats, currentStreak, totalSessions } = get();
    const recent = dailyStats.slice(0, 7);

    const avgSessions = recent.length > 0
      ? recent.reduce((sum, d) => sum + d.sessions, 0) / recent.length
      : 0;

    const completion = Math.min(100, (avgSessions / 4) * 100) * 0.25;
    const consistency = Math.min(100, (recent.filter((d) => d.sessions > 0).length / 7) * 100) * 0.25;
    const quality = Math.min(100, totalSessions > 0 ? 70 + Math.min(30, totalSessions * 0.3) : 0) * 0.20;
    const streak = Math.min(100, (currentStreak / 7) * 100) * 0.15;
    const breaks = 75 * 0.15; // Assume good break habits

    const total = Math.round(completion + consistency + quality + streak + breaks);

    return { completion: Math.round(completion / 0.25), consistency: Math.round(consistency / 0.25), quality: Math.round(quality / 0.20), streak: Math.round(streak / 0.15), breaks: Math.round(breaks / 0.15), total };
  },

  checkBadges: () => {
    const { totalSessions, currentStreak, totalFocusMinutes, focusScore, badges } = get();
    const updated = badges.map((b) => {
      if (b.earned) return b;
      let earned = false;
      if (b.category === "milestones") earned = totalSessions >= b.requirement;
      else if (b.category === "streaks") earned = currentStreak >= b.requirement;
      else if (b.category === "time") earned = totalFocusMinutes >= b.requirement;
      else if (b.category === "quality") earned = focusScore.total >= b.requirement;
      return earned ? { ...b, earned: true, earned_at: new Date().toISOString() } : b;
    });
    set({ badges: updated });
  },

  generateDailyChallenges: () => {
    const { dailyChallenges } = get();
    if (dailyChallenges.length > 0) return;
    const shuffled = [...DAILY_CHALLENGE_POOL].sort(() => Math.random() - 0.5);
    set({
      dailyChallenges: shuffled.slice(0, 3).map((c) => ({ ...c, progress: 0, completed: false })),
    });
  },

  generateWeeklyChallenges: () => {
    const { weeklyChallenges } = get();
    if (weeklyChallenges.length > 0) return;
    const shuffled = [...WEEKLY_CHALLENGE_POOL].sort(() => Math.random() - 0.5);
    set({
      weeklyChallenges: shuffled.slice(0, 2).map((c) => ({ ...c, progress: 0, completed: false })),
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
