import type { AppSettings } from "../types";

export interface CalendarSummary {
  id: string;
  name: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
}

function authHeader(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

export async function fetchCalendars(
  provider: AppSettings["calendarProvider"],
  token: string
): Promise<CalendarSummary[]> {
  if (!token.trim() || provider === "local") return [];

  try {
    if (provider === "google") {
      const response = await fetch(
        "https://www.googleapis.com/calendar/v3/users/me/calendarList",
        { headers: authHeader(token) }
      );
      if (!response.ok) return [];
      const data = (await response.json()) as {
        items?: Array<{ id: string; summary: string }>;
      };
      return (data.items ?? []).map((item) => ({
        id: item.id,
        name: item.summary || item.id,
      }));
    }

    const response = await fetch("https://graph.microsoft.com/v1.0/me/calendars", {
      headers: authHeader(token),
    });
    if (!response.ok) return [];
    const data = (await response.json()) as {
      value?: Array<{ id: string; name: string }>;
    };
    return (data.value ?? []).map((item) => ({
      id: item.id,
      name: item.name || item.id,
    }));
  } catch {
    return [];
  }
}

export async function fetchUpcomingEvents(
  provider: AppSettings["calendarProvider"],
  token: string,
  calendarId: string,
  timeMin: Date,
  timeMax: Date
): Promise<CalendarEvent[]> {
  if (!token.trim() || provider === "local" || !calendarId.trim()) return [];

  try {
    if (provider === "google") {
      const query = new URLSearchParams({
        singleEvents: "true",
        orderBy: "startTime",
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
      });
      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${query.toString()}`,
        { headers: authHeader(token) }
      );
      if (!response.ok) return [];

      const data = (await response.json()) as {
        items?: Array<{
          id: string;
          summary?: string;
          start?: { dateTime?: string; date?: string };
          end?: { dateTime?: string; date?: string };
        }>;
      };

      return (data.items ?? [])
        .map((event) => {
          const startText = event.start?.dateTime ?? event.start?.date;
          const endText = event.end?.dateTime ?? event.end?.date;
          if (!startText) return null;
          const start = new Date(startText);
          const end = endText ? new Date(endText) : new Date(start.getTime() + 30 * 60 * 1000);
          return {
            id: event.id,
            title: event.summary?.trim() || "Calendar event",
            start,
            end,
          } satisfies CalendarEvent;
        })
        .filter((event): event is CalendarEvent => Boolean(event));
    }

    const query = new URLSearchParams({
      $select: "id,subject,start,end",
      $orderby: "start/dateTime",
      $top: "50",
      startDateTime: timeMin.toISOString(),
      endDateTime: timeMax.toISOString(),
    });
    const response = await fetch(
      `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(calendarId)}/calendarView?${query.toString()}`,
      { headers: authHeader(token) }
    );
    if (!response.ok) return [];

    const data = (await response.json()) as {
      value?: Array<{
        id: string;
        subject?: string;
        start?: { dateTime?: string };
        end?: { dateTime?: string };
      }>;
    };

    return (data.value ?? [])
      .map((event) => {
        const startText = event.start?.dateTime;
        const endText = event.end?.dateTime;
        if (!startText) return null;
        const start = new Date(startText);
        const end = endText ? new Date(endText) : new Date(start.getTime() + 30 * 60 * 1000);
        return {
          id: event.id,
          title: event.subject?.trim() || "Calendar event",
          start,
          end,
        } satisfies CalendarEvent;
      })
      .filter((event): event is CalendarEvent => Boolean(event));
  } catch {
    return [];
  }
}
