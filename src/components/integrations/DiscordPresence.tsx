import { useEffect, useRef } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useTimerStore } from "../../stores/timerStore";
import { connectDiscord, disconnectDiscord, startPresenceUpdates, stopUpdates } from "../../services/discord";

export function DiscordPresenceEngine() {
  const discordEnabled = useSettingsStore((s) => s.settings.discordEnabled);
  const timerState = useTimerStore((s) => s.state);
  const connectedRef = useRef(false);

  useEffect(() => {
    if (!discordEnabled) {
      if (connectedRef.current) {
        disconnectDiscord();
        connectedRef.current = false;
      }
      return;
    }

    connectDiscord().then((ok) => {
      connectedRef.current = ok;
    });

    return () => {
      disconnectDiscord();
      connectedRef.current = false;
    };
  }, [discordEnabled]);

  useEffect(() => {
    if (!discordEnabled || !connectedRef.current) return;

    if (timerState !== "idle") {
      startPresenceUpdates(() => ({
        mode: useTimerStore.getState().mode,
        state: useTimerStore.getState().state,
        timeRemaining: useTimerStore.getState().timeRemaining,
        sessionCount: useTimerStore.getState().sessionCount,
      }));
    } else {
      stopUpdates();
    }

    return () => stopUpdates();
  }, [timerState, discordEnabled]);

  return null;
}
