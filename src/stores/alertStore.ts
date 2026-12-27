import { create } from "zustand";
import type { Alert } from "../types";
import { isTrayWindow } from "../services/supabase";
import { markChanged, markDeleted, migrateIds, type Pending } from "../services/syncMerge";

const STORAGE_KEY = "zoneflow-alerts";
const PENDING_KEY = "zoneflow-alerts-pending";

/** Only manual alerts sync; calendar alerts are rebuilt from the calendar on each device. */
export const isSyncedAlert = (alert: Alert) => alert.source === "manual";

function loadAlerts(): { alerts: Alert[]; pending: Pending<Alert> } {
  let alerts: Alert[] = [];
  let pending: Pending<Alert> = {};
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as Alert[];
    alerts = parsed
      .filter((alert) => typeof alert.id === "string")
      .map((alert) => ({
        ...alert,
        source: alert.source ?? "manual",
      }));
    pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "{}") as Pending<Alert>;
  } catch { /* ignore */ }
  // One-time migration of non-UUID ids.
  const migrated = migrateIds(alerts);
  return {
    alerts: migrated.rows,
    pending: markChanged(pending, Object.values(migrated.remap), new Date().toISOString()),
  };
}

function saveAlerts(alerts: Alert[]) {
  if (isTrayWindow) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
}

function savePending(pending: Pending<Alert>) {
  if (isTrayWindow) return;
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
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
  /** Unpushed manual-alert changes, consumed by services/sync.ts. */
  pending: Pending<Alert>;
  lastTriggeredMap: Record<string, string>;

  addAlert: (payload: Omit<Alert, "id" | "createdAt">) => void;
  setCalendarAlerts: (
    payload: Array<
      Omit<Alert, "id" | "createdAt" | "source" | "enabled"> & {
        externalId: string;
      }
    >
  ) => void;
  /** Replaces alerts/pending from sync without marking anything dirty. */
  setSynced: (alerts: Alert[], pending: Pending<Alert>) => void;
  updateAlert: (id: string, updates: Partial<Alert>) => void;
  deleteAlert: (id: string) => void;
  toggleAlert: (id: string) => void;
  getLiveAlerts: () => Alert[];
  getUpcomingAlerts: () => Alert[];
  markTriggered: (id: string, stamp: string) => void;
  shouldTriggerNow: (alert: Alert, now: Date) => boolean;
}

const initial = loadAlerts();
saveAlerts(initial.alerts);
savePending(initial.pending);

export const useAlertStore = create<AlertStoreState>((set, get) => {
  /** Saves `next` and marks the given alert dirty if it syncs. */
  const commit = (next: Alert[], changed?: Alert, deleted = false) => {
    let pending = get().pending;
    if (changed && isSyncedAlert(changed)) {
      const at = new Date().toISOString();
      pending = deleted ? markDeleted(pending, changed, at) : markChanged(pending, [changed.id], at);
      savePending(pending);
    }
    set({ alerts: next, pending });
    saveAlerts(next);
  };

  return {
    alerts: initial.alerts,
    pending: initial.pending,
    lastTriggeredMap: {},

    addAlert: (payload) => {
      const alert: Alert = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        ...payload,
      };
      commit([...get().alerts, alert], alert);
    },

    setSynced: (alerts, pending) => {
      set({ alerts, pending });
      saveAlerts(alerts);
      savePending(pending);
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
      commit(next, next.find((alert) => alert.id === id));
    },

    deleteAlert: (id) => {
      const alert = get().alerts.find((a) => a.id === id);
      commit(get().alerts.filter((a) => a.id !== id), alert, true);
    },

    toggleAlert: (id) => {
      const next = get().alerts.map((alert) =>
        alert.id === id ? { ...alert, enabled: !alert.enabled } : alert
      );
      commit(next, next.find((alert) => alert.id === id));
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
  };
});
