import { useStatsStore } from "../../stores/statsStore";
import { useAuthStore } from "../../stores/authStore";
import type { BadgeCategory } from "../../types";

const categoryLabels: Record<BadgeCategory, string> = {
  milestones: "Milestones",
  streaks: "Streaks",
  time: "Time",
  quality: "Quality",
  special: "Special",
};

const categoryColors: Record<BadgeCategory, string> = {
  milestones: "#4F8CFF",
  streaks: "#FF9F43",
  time: "#40FFB0",
  quality: "#C77DFF",
  special: "#FFD93D",
};

export function BadgesView() {
  const badges = useStatsStore((s) => s.badges);
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-full text-zf-text-secondary">
        Sign in to view your badges
      </div>
    );
  }

  const categories = Object.keys(categoryLabels) as BadgeCategory[];
  const earned = badges.filter((b) => b.earned).length;
  const locked = badges.length - earned;

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">Badges</h1>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <SummaryCard label="Earned" value={earned.toString()} color="#40FFB0" />
          <SummaryCard label="Locked" value={locked.toString()} color="#C77DFF" />
        </div>

        {categories.map((cat) => {
          const catBadges = badges.filter((b) => b.category === cat);
          return (
            <div key={cat} className="mb-6">
              <h3
                className="text-[10px] font-bold tracking-widest mb-3"
                style={{ color: categoryColors[cat] }}
              >
                {categoryLabels[cat].toUpperCase()}
              </h3>
              <div className="grid grid-cols-4 gap-3">
                {catBadges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`bg-zf-surface rounded-xl p-4 text-center transition-opacity ${
                      badge.earned ? "" : "opacity-30"
                    }`}
                  >
                    <div className="text-2xl mb-2">{badge.icon}</div>
                    <div className="text-xs font-medium">{badge.name}</div>
                    <div className="text-[10px] text-zf-text-secondary mt-1">
                      {badge.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-zf-surface rounded-xl p-4 border border-zf-divider">
      <div className="text-[10px] tracking-widest text-zf-text-secondary mb-2">{label.toUpperCase()}</div>
      <div className="text-2xl font-bold font-mono" style={{ color }}>
        {value}
      </div>
    </div>
  );
}
