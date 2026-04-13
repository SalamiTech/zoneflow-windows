import {
  Timer,
  CheckSquare,
  Lightbulb,
  BarChart3,
  Target,
  Award,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAppStore } from "../../stores/appStore";
import { useTimerStore } from "../../stores/timerStore";
import { useAuthStore } from "../../stores/authStore";
import { SIDEBAR_ITEMS } from "../../lib/constants";
import { modeColor } from "../../lib/theme";
import type { SidebarTab } from "../../types";

const iconMap: Record<SidebarTab, React.ReactNode> = {
  timer: <Timer size={18} />,
  tasks: <CheckSquare size={18} />,
  ideas: <Lightbulb size={18} />,
  stats: <BarChart3 size={18} />,
  focusScore: <Target size={18} />,
  badges: <Award size={18} />,
  rooms: <Users size={18} />,
  settings: <Settings size={18} />,
};

export function Sidebar() {
  const { activeTab, setActiveTab, sidebarCollapsed, toggleSidebar } = useAppStore();
  const timerState = useTimerStore((s) => s.state);
  const timerMode = useTimerStore((s) => s.mode);
  const displayTime = useTimerStore((s) => s.displayTime);
  const profile = useAuthStore((s) => s.profile);

  const accentColor = modeColor(timerMode);

  return (
    <div
      className={`flex flex-col h-full bg-zf-surface border-r border-zf-divider transition-all duration-200 ${
        sidebarCollapsed ? "w-16" : "w-[180px]"
      }`}
    >
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-4 border-b border-zf-divider">
        {!sidebarCollapsed && (
          <span className="text-sm font-bold tracking-wider" style={{ color: accentColor }}>
            ZONEFLOW
          </span>
        )}
        <button
          onClick={toggleSidebar}
          className="ml-auto p-1 rounded hover:bg-zf-surface-light text-zf-text-secondary"
        >
          {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {/* Timer mini display */}
      {timerState !== "idle" && (
        <div className="px-4 py-3 border-b border-zf-divider">
          <div
            className="text-center font-mono text-lg font-light"
            style={{ color: accentColor }}
          >
            {sidebarCollapsed ? displayTime().split(":")[0] : displayTime()}
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-2">
        {SIDEBAR_ITEMS.map((section) => (
          <div key={section.section} className="mb-2">
            {!sidebarCollapsed && (
              <div className="px-4 py-1.5 text-[10px] font-bold tracking-widest text-zf-text-secondary">
                {section.section}
              </div>
            )}
            {section.items.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
                    isActive
                      ? "bg-zf-surface-light text-white"
                      : "text-zf-text-secondary hover:text-white hover:bg-zf-surface-light/50"
                  } ${sidebarCollapsed ? "justify-center" : ""}`}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <span style={isActive ? { color: accentColor } : undefined}>
                    {iconMap[item.id]}
                  </span>
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User */}
      {profile && !sidebarCollapsed && (
        <div className="px-4 py-3 border-t border-zf-divider">
          <div className="text-xs text-zf-text-secondary truncate">
            {profile.display_name || "User"}
          </div>
        </div>
      )}
    </div>
  );
}
