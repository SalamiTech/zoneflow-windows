import { create } from "zustand";
import type { SidebarTab } from "../types";

interface AppStoreState {
  activeTab: SidebarTab;
  sidebarCollapsed: boolean;
  quickCaptureOpen: boolean;

  setActiveTab: (tab: SidebarTab) => void;
  toggleSidebar: () => void;
  setQuickCaptureOpen: (open: boolean) => void;
}

export const useAppStore = create<AppStoreState>((set) => ({
  activeTab: "timer",
  sidebarCollapsed: false,
  quickCaptureOpen: false,

  setActiveTab: (tab) => set({ activeTab: tab }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setQuickCaptureOpen: (open) => set({ quickCaptureOpen: open }),
}));
