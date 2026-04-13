import type { TimerMode } from "../types";

export const colors = {
  bg: "#07090F",
  surface: "#0D1117",
  surfaceLight: "#161B22",
  text: "#FFFFFF",
  textSecondary: "rgba(255, 255, 255, 0.5)",
  divider: "rgba(255, 255, 255, 0.04)",
  accent: "#4F8CFF",
  break: "#40FFB0",
  longBreak: "#C77DFF",
  warning: "#FFD93D",
  danger: "#FF6B6B",
  orange: "#FF9F43",
} as const;

export const workspaceColors = [
  "#4F8CFF",
  "#FF6B6B",
  "#40FFB0",
  "#FFD93D",
  "#C77DFF",
  "#FF9F43",
  "#54A0FF",
];

export function modeColor(mode: TimerMode): string {
  switch (mode) {
    case "focus":
      return colors.accent;
    case "break":
      return colors.break;
    case "longBreak":
      return colors.longBreak;
  }
}

export function modeLabel(mode: TimerMode): string {
  switch (mode) {
    case "focus":
      return "FOCUS";
    case "break":
      return "BREAK";
    case "longBreak":
      return "LONG BREAK";
  }
}
