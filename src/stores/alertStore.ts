import { create } from "zustand";
import type { Alert } from "../types";

const STORAGE_KEY = "zoneflow-alerts";

function loadAlerts(): Alert[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Alert[];
    return parsed
      .filter((alert) => typeof alert.id === "string")
      .map((alert) => ({
        ...alert,
        source: alert.source ?? "manual",
      }));
  } catch {
    return [];
  }
}

function saveAlerts(alerts: Alert[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
}

function toMinutes(hour: number, minute: number): number {
  return hour * 60 + minute;
}

function isLive(alert: Alert, now: Date): boolean {
  if (!alert.enabled) return false;
  const today = now.toISOString().slice(0, 10);
  if (alert.scheduledDate && alert.scheduledDate !== today) return false;
  const minutesNow = toMinutes(now.getHours(), now.getMinutes());
  const start = toMinutes(alert.startHour, alert.startMinute);
  const end = toMinutes(alert.endHour, alert.endMinute);

  if (end >= start) {
    return minutesNow >= start && minutesNow <= end;
  }
  return minutesNow >= start || minutesNow <= end;
}

interface AlertStoreState {
  alerts: Alert[];
  lastTriggeredMap: Record<string, string>;

  addAlert: (payload: Omit<Alert, "id" | "createdAt">) => void;
  setCalendarAlerts: (
    payload: Array<
      Omit<Alert, "id" | "createdAt" | "source" | "enabled"> & {
        externalId: string;
      }
    >
  ) => void;
  updateAlert: (id: string, updates: Partial<Alert>) => void;
  deleteAlert: (id: string) => void;
  toggleAlert: (id: string) => void;
  getLiveAlerts: () => Alert[];
  getUpcomingAlerts: () => Alert[];
  markTriggered: (id: string, stamp: string) => void;
  shouldTriggerNow: (alert: Alert, now: Date) => boolean;
}

export const useAlertStore = create<AlertStoreState>((set, get) => ({
  alerts: loadAlerts(),
  lastTriggeredMap: {},

  addAlert: (payload) => {
    const next = [
      ...get().alerts,
      {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        ...payload,
      },
    ];
    set({ alerts: next });
    saveAlerts(next);
  },

  setCalendarAlerts: (payload) => {
    const current = get().alerts;
    const manualAlerts = current.filter((alert) => alert.source !== "calendar");
    const existingCalendarByExternalId = new Map(
      current
        .filter((alert) => alert.source === "calendar" && alert.externalId)
        .map((alert) => [alert.externalId as string, alert])
    );

    const calendarAlerts: Alert[] = payload.map((item) => {
      const existing = existingCalendarByExternalId.get(item.externalId);
      return {
        id: existing?.id ?? crypto.randomUUID(),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        source: "calendar",
        enabled: true,
        ...item,
      };
    });

    const next = [...manualAlerts, ...calendarAlerts];
    set({ alerts: next });
    saveAlerts(next);
  },

  updateAlert: (id, updates) => {
    const next = get().alerts.map((alert) =>
      alert.id === id ? { ...alert, ...updates } : alert
    );
    set({ alerts: next });
    saveAlerts(next);
  },

  deleteAlert: (id) => {
    const next = get().alerts.filter((alert) => alert.id !== id);
    set({ alerts: next });
    saveAlerts(next);
  },

  toggleAlert: (id) => {
    const next = get().alerts.map((alert) =>
      alert.id === id ? { ...alert, enabled: !alert.enabled } : alert
    );
    set({ alerts: next });
    saveAlerts(next);
  },

  getLiveAlerts: () => {
    const now = new Date();
    return get().alerts.filter((alert) => isLive(alert, now));
  },

  getUpcomingAlerts: () => {
    const now = new Date();
    const nowMinutes = toMinutes(now.getHours(), now.getMinutes());
    const today = now.toISOString().slice(0, 10);
    return get()
      .alerts
      .filter((alert) => alert.enabled)
      .filter((alert) => !alert.scheduledDate || alert.scheduledDate === today)
      .filter((alert) => {
        const start = toMinutes(alert.startHour, alert.startMinute);
        return start > nowMinutes;
      })
      .sort(
        (a, b) =>
          toMinutes(a.startHour, a.startMinute) - toMinutes(b.startHour, b.startMinute)
      );
  },

  markTriggered: (id, stamp) => {
    set((state) => ({
      lastTriggeredMap: { ...state.lastTriggeredMap, [id]: stamp },
    }));
  },

  shouldTriggerNow: (alert, now) => {
    if (!alert.enabled) return false;
    const today = now.toISOString().slice(0, 10);
    if (alert.scheduledDate && alert.scheduledDate !== today) return false;
    const stamp = `${now.toISOString().slice(0, 10)}-${now.getHours()}-${now.getMinutes()}`;
    const last = get().lastTriggeredMap[alert.id];
    if (last === stamp) return false;
    return now.getHours() === alert.startHour && now.getMinutes() === alert.startMinute;
  },
}));
