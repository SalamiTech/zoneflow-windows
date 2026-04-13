import { useEffect } from "react";
import { useStatsStore } from "../../stores/statsStore";
import { useAuthStore } from "../../stores/authStore";
import { getScoreLabel, getScoreTip } from "../../lib/constants";
import {
  Target,
  TrendingUp,
  TrendingDown,
  Minus,
  Zap,
  Flame,
  Coffee,
  Trophy,
  CalendarDays,
  CalendarRange,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

export function FocusScoreView() {
  const {
    focusScore,
    scoreTrend,
    dailyChallenges,
    weeklyChallenges,
    badges,
    totalSessions,
    fetchStats,
    getWeakestFactor,
  } = useStatsStore();
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (user) fetchStats();
  }, [user]);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-full text-zf-text-secondary">
        Sign in to view your focus score
      </div>
    );
  }

  const scoreColor =
    focusScore.total >= 80 ? "#40FFB0" : focusScore.total >= 50 ? "#FFD93D" : "#FF6B6B";
  const label = getScoreLabel(focusScore.total);
  const weakest = getWeakestFactor();
  const tip = getScoreTip(weakest);

  const TrendIcon = scoreTrend === "rising" ? TrendingUp : scoreTrend === "falling" ? TrendingDown : Minus;
  const trendColor = scoreTrend === "rising" ? "#40FFB0" : scoreTrend === "falling" ? "#FF6B6B" : "rgba(255,255,255,0.5)";
  const trendLabel = scoreTrend === "rising" ? "Rising" : scoreTrend === "falling" ? "Falling" : "Stable";
  const recentEarnedBadges = [...badges]
    .filter((badge) => badge.earned)
    .sort((a, b) => {
      const aDate = a.earned_at ? new Date(a.earned_at).getTime() : 0;
      const bDate = b.earned_at ? new Date(b.earned_at).getTime() : 0;
      return bDate - aDate;
    })
    .slice(0, 6);

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-xl font-bold mb-6">Focus Score</h1>

        {totalSessions === 0 && (
          <div className="mb-6 bg-zf-surface rounded-xl p-4 border border-zf-divider">
            <div className="flex items-center gap-2 text-zf-accent mb-2">
              <Sparkles size={16} />
              <span className="text-sm font-semibold">Welcome to Focus Score</span>
            </div>
            <p className="text-xs text-zf-text-secondary">
              Complete your first session to generate personalized insights and challenge progress.
            </p>
          </div>
        )}

        {/* Main score */}
        <div className="flex flex-col items-center mb-8">
          <div className="relative w-[160px] h-[160px]">
            <svg width={160} height={160} className="-rotate-90">
              <circle
                cx={80}
                cy={80}
                r={70}
                fill="none"
                stroke="rgba(255,255,255,0.04)"
                strokeWidth={8}
              />
              <circle
                cx={80}
                cy={80}
                r={70}
                fill="none"
                stroke={scoreColor}
                strokeWidth={8}
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 70}
                strokeDashoffset={2 * Math.PI * 70 * (1 - focusScore.total / 100)}
                style={{ transition: "stroke-dashoffset 1s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-bold font-mono" style={{ color: scoreColor }}>
                {focusScore.total}
              </span>
              <span className="text-[10px] tracking-widest text-zf-text-secondary">FOCUS SCORE</span>
            </div>
          </div>

          {/* Label + Trend */}
          <div className="flex items-center gap-3 mt-3">
            <span className="text-sm font-medium" style={{ color: scoreColor }}>{label}</span>
            <div className="flex items-center gap-1" style={{ color: trendColor }}>
              <TrendIcon size={14} />
              <span className="text-xs">{trendLabel}</span>
            </div>
          </div>

          {/* Personalized tip */}
          <p className="text-xs text-zf-text-secondary mt-2 text-center max-w-xs">{tip}</p>
        </div>

        {/* Score breakdown */}
        <div className="bg-zf-surface rounded-xl p-6 mb-6">
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-4">
            BREAKDOWN
          </h3>
          <div className="space-y-3">
            <ScoreBar icon={<Target size={16} />} label="Completion" value={focusScore.completion} weight="25%" color="#4F8CFF" />
            <ScoreBar icon={<TrendingUp size={16} />} label="Consistency" value={focusScore.consistency} weight="25%" color="#40FFB0" />
            <ScoreBar icon={<Zap size={16} />} label="Quality" value={focusScore.quality} weight="20%" color="#C77DFF" />
            <ScoreBar icon={<Flame size={16} />} label="Streak" value={focusScore.streak} weight="15%" color="#FF9F43" />
            <ScoreBar icon={<Coffee size={16} />} label="Breaks" value={focusScore.breaks} weight="15%" color="#FFD93D" />
          </div>
        </div>

        {/* Challenges */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-zf-surface rounded-xl p-6">
            <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-4">
              DAILY CHALLENGES
            </h3>
            <div className="space-y-3">
              {dailyChallenges.map((c) => (
                <ChallengeItem key={c.id} challenge={c} period="Daily" />
              ))}
              {dailyChallenges.length === 0 && (
                <p className="text-sm text-zf-text-secondary">No challenges today</p>
              )}
            </div>
          </div>
          <div className="bg-zf-surface rounded-xl p-6">
            <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-4">
              WEEKLY CHALLENGES
            </h3>
            <div className="space-y-3">
              {weeklyChallenges.map((c) => (
                <ChallengeItem key={c.id} challenge={c} period="Weekly" />
              ))}
              {weeklyChallenges.length === 0 && (
                <p className="text-sm text-zf-text-secondary">No challenges this week</p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-zf-surface rounded-xl p-6 mt-6">
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-4">
            RECENT BADGES
          </h3>
          {recentEarnedBadges.length === 0 ? (
            <p className="text-sm text-zf-text-secondary">
              Keep going. Your first badges will show up here.
            </p>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {recentEarnedBadges.map((badge) => (
                <div
                  key={badge.id}
                  className="min-w-[120px] bg-zf-surface-light rounded-lg p-3 flex-shrink-0"
                >
                  <div className="text-xl mb-1">{badge.icon}</div>
                  <div className="text-xs font-semibold">{badge.name}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ScoreBar({
  icon,
  label,
  value,
  weight,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  weight: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div style={{ color }}>{icon}</div>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm">{label}</span>
          <span className="text-xs text-zf-text-secondary">{weight}</span>
        </div>
        <div className="h-1.5 bg-zf-surface-light rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${value}%`, backgroundColor: color }}
          />
        </div>
      </div>
      <span className="text-sm font-mono w-8 text-right" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

function ChallengeItem({
  challenge,
  period,
}: {
  challenge: { title: string; description: string; progress: number; target: number; completed: boolean };
  period: "Daily" | "Weekly";
}) {
  const pct = Math.min(100, (challenge.progress / challenge.target) * 100);
  const ChallengeIcon =
    challenge.title.toLowerCase().includes("task") ? CheckCircle2 : Trophy;
  const PeriodIcon = period === "Daily" ? CalendarDays : CalendarRange;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ChallengeIcon size={13} className="text-zf-accent" />
          <span className="text-sm">{challenge.title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-zf-surface-light text-zf-text-secondary border border-zf-divider">
            <PeriodIcon size={10} />
            {period}
          </span>
          {challenge.completed && <span className="text-xs text-zf-break">Done!</span>}
        </div>
      </div>
      <p className="text-[10px] text-zf-text-secondary">{challenge.description}</p>
      <div className="h-1 bg-zf-surface-light rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-zf-accent transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
