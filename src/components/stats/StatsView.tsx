import { useEffect } from "react";
import { useStatsStore } from "../../stores/statsStore";
import { useAuthStore } from "../../stores/authStore";
import { useFocusShieldStore } from "../../stores/focusShieldStore";
import { BarChart3, Flame, Clock, CheckCircle } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";

export function StatsView() {
  const { fetchStats, getLast7Days, currentStreak, longestStreak, totalFocusMinutes, totalSessions, loading } =
    useStatsStore();
  const user = useAuthStore((s) => s.user);
  const avgShieldScore = useFocusShieldStore((s) => s.avgScore());
  const totalDistractions = useFocusShieldStore((s) => s.totalDistractions());
  const topApps = useFocusShieldStore((s) => s.topDistractingApps());

  useEffect(() => {
    if (user) fetchStats();
  }, [user]);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-full text-zf-text-secondary">
        Sign in to view your statistics
      </div>
    );
  }

  const last7Days = getLast7Days();
  const chartData = last7Days.map((d) => ({
    ...d,
    label: format(parseISO(d.date), "EEE"),
  }));

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-xl font-bold mb-6">Statistics</h1>

        {/* Summary cards */}
        <div className="grid grid-cols-4 gap-3 mb-8">
          <SummaryCard
            icon={<BarChart3 size={18} />}
            label="Total Sessions"
            value={totalSessions.toString()}
            color="#4F8CFF"
          />
          <SummaryCard
            icon={<Clock size={18} />}
            label="Focus Time"
            value={`${Math.floor(totalFocusMinutes / 60)}h ${totalFocusMinutes % 60}m`}
            color="#40FFB0"
          />
          <SummaryCard
            icon={<Flame size={18} />}
            label="Current Streak"
            value={`${currentStreak} days`}
            color="#FF9F43"
          />
          <SummaryCard
            icon={<CheckCircle size={18} />}
            label="Longest Streak"
            value={`${longestStreak} days`}
            color="#C77DFF"
          />
        </div>

        {/* Weekly chart */}
        <div className="bg-zf-surface rounded-xl p-6">
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-4">
            LAST 7 DAYS
          </h3>
          <div className="h-[240px]">
            {loading ? (
              <div className="flex items-center justify-center h-full text-zf-text-secondary">
                Loading...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 12 }}
                    axisLine={{ stroke: "rgba(255,255,255,0.04)" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#161B22",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: 8,
                      color: "#fff",
                      fontSize: 12,
                    }}
                    formatter={(value, name) => [
                      name === "focusMinutes" ? `${value}m` : value,
                      name === "focusMinutes" ? "Focus Time" : "Sessions",
                    ]}
                  />
                  <Bar dataKey="sessions" fill="#4F8CFF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="focusMinutes" fill="#4F8CFF40" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Focus Shield trends */}
        <div className="mt-6 bg-zf-surface rounded-xl p-6">
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-4">
            FOCUS SHIELD TRENDS
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <TrendCard label="Avg Score" value={avgShieldScore.toString()} color="#4F8CFF" />
            <TrendCard
              label="Distractions (7d)"
              value={totalDistractions.toString()}
              color="#FF9F43"
            />
            <TrendCard
              label="Top Apps"
              value={topApps.slice(0, 2).map((app) => app.name).join(", ") || "None"}
              color="#40FFB0"
            />
            <TrendCard
              label="Tips"
              value={
                totalDistractions > 8
                  ? "Enable stricter focus gate and shorter sessions"
                  : "Current focus hygiene is strong"
              }
              color="#C77DFF"
            />
          </div>
        </div>

        {/* Daily breakdown */}
        <div className="mt-6 bg-zf-surface rounded-xl p-6">
          <h3 className="text-[10px] font-bold tracking-widest text-zf-text-secondary mb-4">
            DAILY BREAKDOWN
          </h3>
          <div className="space-y-2">
            {last7Days.map((day) => (
              <div
                key={day.date}
                className="flex items-center justify-between py-2 border-b border-zf-divider last:border-0"
              >
                <span className="text-sm text-zf-text-secondary">
                  {format(parseISO(day.date), "EEEE, MMM d")}
                </span>
                <div className="flex gap-4 text-sm">
                  <span className="font-mono text-zf-accent">{day.sessions} sessions</span>
                  <span className="font-mono text-zf-text-secondary">{day.focusMinutes}m</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-zf-surface rounded-xl p-4">
      <div className="mb-2" style={{ color }}>
        {icon}
      </div>
      <div className="text-lg font-bold font-mono" style={{ color }}>
        {value}
      </div>
      <div className="text-[10px] text-zf-text-secondary mt-1">{label}</div>
    </div>
  );
}

function TrendCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-zf-surface-light rounded-lg p-3">
      <div className="text-[10px] text-zf-text-secondary mb-1">{label}</div>
      <div className="text-sm font-medium" style={{ color }}>
        {value}
      </div>
    </div>
  );
}
