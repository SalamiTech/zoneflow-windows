import { create } from "zustand";

interface SessionReport {
  timestamp: string;
  distractions: number;
  score: number;
  apps: Record<string, number>;
}

interface FocusShieldStoreState {
  isActive: boolean;
  distractionCount: number;
  distractionApps: Record<string, number>;
  sessionHistory: SessionReport[];
  focusGateOpen: boolean;
  breakGateOpen: boolean;
  breakGateRemaining: number;
  dndSupported: boolean;
  dndActive: boolean;

  activate: () => void;
  deactivate: () => void;
  registerDistraction: (appName?: string) => void;
  openFocusGate: () => void;
  closeFocusGate: () => void;
  openBreakGate: (remainingSeconds: number) => void;
  closeBreakGate: () => void;
  setDndSupported: (supported: boolean) => void;
  setDndActive: (active: boolean) => void;
  setDndState: (supported: boolean, active: boolean) => void;
  avgScore: () => number;
  totalDistractions: () => number;
  topDistractingApps: () => { name: string; count: number }[];
}

const STORAGE_KEY = "zoneflow-focus-shield-history";

function loadHistory(): SessionReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SessionReport[];
  } catch {
    return [];
  }
}

function saveHistory(history: SessionReport[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}

function scoreFromDistractions(distractions: number): number {
  return Math.max(20, 100 - distractions * 8);
}

export const useFocusShieldStore = create<FocusShieldStoreState>((set, get) => ({
  isActive: false,
  distractionCount: 0,
  distractionApps: {},
  sessionHistory: loadHistory(),
  focusGateOpen: false,
  breakGateOpen: false,
  breakGateRemaining: 0,
  dndSupported: false,
  dndActive: false,

  activate: () => {
    set({
      isActive: true,
      distractionCount: 0,
      distractionApps: {},
      focusGateOpen: false,
      breakGateOpen: false,
    });
  },

  deactivate: () => {
    const { isActive, distractionCount, distractionApps, sessionHistory } = get();
    if (!isActive) return;
    const report: SessionReport = {
      timestamp: new Date().toISOString(),
      distractions: distractionCount,
      score: scoreFromDistractions(distractionCount),
      apps: distractionApps,
    };
    const next = [...sessionHistory, report].slice(-120);
    saveHistory(next);
    set({
      isActive: false,
      focusGateOpen: false,
      breakGateOpen: false,
      breakGateRemaining: 0,
      sessionHistory: next,
    });
  },

  registerDistraction: (appName = "Unknown App") => {
    const count = get().distractionCount + 1;
    set((state) => ({
      distractionCount: count,
      distractionApps: {
        ...state.distractionApps,
        [appName]: (state.distractionApps[appName] ?? 0) + 1,
      },
    }));
  },

  openFocusGate: () => set({ focusGateOpen: true }),
  closeFocusGate: () => set({ focusGateOpen: false }),
  openBreakGate: (remainingSeconds) =>
    set({ breakGateOpen: true, breakGateRemaining: remainingSeconds }),
  closeBreakGate: () => set({ breakGateOpen: false, breakGateRemaining: 0 }),
  setDndSupported: (supported) => set({ dndSupported: supported }),
  setDndActive: (active) => set({ dndActive: active }),
  setDndState: (supported, active) => set({ dndSupported: supported, dndActive: active }),

  avgScore: () => {
    const recent = get().sessionHistory.slice(-7);
    if (recent.length === 0) return 0;
    return Math.round(
      recent.reduce((sum, session) => sum + session.score, 0) / recent.length
    );
  },

  totalDistractions: () =>
    get()
      .sessionHistory.slice(-7)
      .reduce((sum, session) => sum + session.distractions, 0),

  topDistractingApps: () => {
    const counts: Record<string, number> = {};
    for (const report of get().sessionHistory) {
      for (const [name, count] of Object.entries(report.apps)) {
        counts[name] = (counts[name] ?? 0) + count;
      }
    }
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  },
}));
