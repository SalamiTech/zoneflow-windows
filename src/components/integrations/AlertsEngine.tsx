import { useEffect } from "react";
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import { useAlertStore } from "../../stores/alertStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { fetchUpcomingEvents } from "../../services/calendar";

export function AlertsEngine() {
  const alerts = useAlertStore((s) => s.alerts);
  const setCalendarAlerts = useAlertStore((s) => s.setCalendarAlerts);
  const settings = useSettingsStore((s) => s.settings);

  useEffect(() => {
    if (
      !settings.calendarEnabled ||
      !settings.calendarAccessGranted ||
      settings.calendarProvider === "local" ||
      !settings.calendarAccessToken.trim() ||
      !settings.calendarName.trim()
    ) {
      setCalendarAlerts([]);
      return;
    }

    let cancelled = false;

    const syncCalendarAlerts = async () => {
      const now = new Date();
      const horizon = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const events = await fetchUpcomingEvents(
        settings.calendarProvider,
        settings.calendarAccessToken.trim(),
        settings.calendarName,
        now,
        horizon
      );

      if (cancelled) return;
      setCalendarAlerts(
        events.map((event) => ({
          externalId: `${settings.calendarProvider}:${event.id}`,
          title: event.title,
          startHour: event.start.getHours(),
          startMinute: event.start.getMinutes(),
          endHour: event.end.getHours(),
          endMinute: event.end.getMinutes(),
          scheduledDate: event.start.toISOString().slice(0, 10),
        }))
      );
    };

    syncCalendarAlerts();
    const interval = setInterval(syncCalendarAlerts, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [
    settings.calendarEnabled,
    settings.calendarAccessGranted,
    settings.calendarProvider,
    settings.calendarAccessToken,
    settings.calendarName,
    setCalendarAlerts,
  ]);

  useEffect(() => {
    const tick = async () => {
      const now = new Date();
      const store = useAlertStore.getState();
      const pending = store.alerts.filter((alert) => store.shouldTriggerNow(alert, now));
      if (pending.length === 0) return;

      let granted = await isPermissionGranted();
      if (!granted) {
        granted = (await requestPermission()) === "granted";
      }
      if (!granted) return;

      for (const alert of pending) {
        sendNotification({
          title: "ZoneFlow Alert",
          body: `${alert.title} is live now`,
        });
        store.markTriggered(
          alert.id,
          `${now.toISOString().slice(0, 10)}-${now.getHours()}-${now.getMinutes()}`
        );
      }
    };

    tick();
    const interval = setInterval(tick, 30000);
    return () => clearInterval(interval);
  }, [alerts]);

  return null;
}
