import { useState } from "react";
import { useAuthStore } from "../../stores/authStore";
import { useTaskStore } from "../../stores/taskStore";
import { workspaceColors } from "../../lib/theme";
import { SettingsInput, SettingsSection } from "./SettingsControls";

export function WorkspacesSettings() {
  const user = useAuthStore((s) => s.user);
  const { workspaces, addWorkspace, deleteWorkspace } = useTaskStore();
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [newWorkspaceColor, setNewWorkspaceColor] = useState(workspaceColors[0]);

  const handleCreateWorkspace = async () => {
    if (!newWorkspaceName.trim()) return;
    await addWorkspace(newWorkspaceName.trim(), newWorkspaceColor);
    setNewWorkspaceName("");
  };

  return (
    <>
      <SettingsSection title="WORKSPACES">
        {!user ? (
          <p className="text-sm text-zf-text-secondary">
            Sign in to manage workspaces.
          </p>
        ) : (
          <>
            <div className="space-y-2">
              {workspaces.map((workspace) => (
                <div key={workspace.id} className="flex items-center gap-3 bg-zf-surface-light rounded-lg px-3 py-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: workspace.color_hex }}
                  />
                  <span className="text-sm flex-1">{workspace.name}</span>
                  <button
                    onClick={() => deleteWorkspace(workspace.id)}
                    className="text-xs text-zf-danger hover:text-red-300"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-zf-divider">
              <SettingsInput
                label="New Workspace"
                value={newWorkspaceName}
                onChange={setNewWorkspaceName}
                placeholder="Workspace name"
              />
              <div className="flex gap-2 mt-2">
                {workspaceColors.map((color) => (
                  <button
                    key={color}
                    onClick={() => setNewWorkspaceColor(color)}
                    className={`w-6 h-6 rounded-full border ${
                      newWorkspaceColor === color
                        ? "border-white"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <button
                onClick={handleCreateWorkspace}
                className="mt-3 px-3 py-2 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium"
              >
                Add Workspace
              </button>
            </div>
          </>
        )}
      </SettingsSection>
    </>
  );
}
