import { useEffect, useState } from "react";
import { useAuthStore } from "../../stores/authStore";
import { useTaskStore } from "../../stores/taskStore";
import { AuthView } from "../auth/AuthView";
import { GeneralSettings } from "./GeneralSettings";
import { TimerSettings } from "./TimerSettings";
import { ShieldSettings } from "./ShieldSettings";
import { WorkspacesSettings } from "./WorkspacesSettings";
import { IntegrationsSettings } from "./IntegrationsSettings";
import { AISettings } from "./AISettings";
import { AboutSettings } from "./AboutSettings";
import { DataSettings } from "./DataSettings";

type SettingsTab = "general" | "timer" | "shield" | "workspaces" | "integrations" | "developer" | "about";

const tabs: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "timer", label: "Timer" },
  { id: "shield", label: "Shield" },
  { id: "workspaces", label: "Workspaces" },
  { id: "integrations", label: "Integrations" },
  { id: "developer", label: "Developer" },
  { id: "about", label: "About" },
];

export function SettingsView() {
  const user = useAuthStore((s) => s.user);
  const fetchWorkspaces = useTaskStore((s) => s.fetchWorkspaces);
  const [showAuth, setShowAuth] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");

  useEffect(() => {
    if (user) fetchWorkspaces();
  }, [user, fetchWorkspaces]);

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-xl font-bold mb-4">Settings</h1>

        <div className="flex gap-2 overflow-x-auto mb-6 pb-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-lg text-sm whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? "bg-zf-accent/20 text-zf-accent border border-zf-accent/30"
                  : "bg-zf-surface text-zf-text-secondary hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "general" && <GeneralSettings onSignIn={() => setShowAuth(true)} />}
        {activeTab === "timer" && <TimerSettings />}
        {activeTab === "shield" && <ShieldSettings />}
        {activeTab === "workspaces" && <WorkspacesSettings />}
        {activeTab === "integrations" && <IntegrationsSettings />}
        {activeTab === "developer" && <AISettings />}
        {activeTab === "about" && (
          <>
            <AboutSettings />
            <DataSettings />
          </>
        )}

        {showAuth && <AuthView onClose={() => setShowAuth(false)} />}
      </div>
    </div>
  );
}
