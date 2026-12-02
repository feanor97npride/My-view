import { revalidateTag, unstable_cache } from "next/cache";
import { cache } from "react";
import { getCurrentUserEmail } from "./user";

// Read-only Google Calendar access for "today" (no SDK: plain REST keeps the dependency count down).
const API = "https://www.googleapis.com/calendar/v3";

export type CalEvent = {
  id: string;
  title: string;
  calendar: string;
  start: Date;
  end: Date;
  allDay: boolean;
  startDate?: string; // YYYY-MM-DD for all-day events (timezone-independent)
  endDate?: string;   // exclusive YYYY-MM-DD for all-day events
  link: string | null; // opens the event in Google Calendar
};

type GEvent = {
  id: string;
  summary?: string;
  status?: string;
  htmlLink?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
};

// Start/end instants of the calendar day containing `now` in IANA zone `tz`.
export function dayWindow(now: Date, tz: string): { start: Date; end: Date } {
  const wall = (d: Date) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
      }).formatToParts(d).map((x) => [x.type, x.value]),
    );
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  };
  const offset = (d: Date) => wall(d) - d.getTime();
  const today = wall(now);
  const midnight = Date.UTC(new Date(today).getUTCFullYear(), new Date(today).getUTCMonth(), new Date(today).getUTCDate());
  const next = midnight + 86_400_000;
  // shortcut: offset read at local midnight, so the one DST-switch hour may be off, fine for a daily view
  return {
    start: new Date(midnight - offset(new Date(midnight))),
    end: new Date(next - offset(new Date(next))),
  };
}

export function toEvent(e: GEvent, calendar: string): CalEvent {
  const allDay = !e.start.dateTime;
  if (allDay) {
    const startDate = e.start.date ?? "";
    const endDate = e.end.date ?? startDate;
    return {
      id: e.id,
      title: e.summary ?? "(sem título)",
      calendar,
      // Anchor all-day Date at 12:00 UTC so formatting in any timezone (UTC-11..UTC+11) keeps the exact calendar date.
      start: startDate ? new Date(`${startDate}T12:00:00Z`) : new Date(0),
      end: endDate ? new Date(`${endDate}T12:00:00Z`) : new Date(0),
      allDay: true,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      link: e.htmlLink ?? null,
    };
  }
  return {
    id: e.id,
    title: e.summary ?? "(sem título)",
    calendar,
    start: new Date(e.start.dateTime ?? 0),
    end: new Date(e.end.dateTime ?? 0),
    allDay: false,
    link: e.htmlLink ?? null,
  };
}

/**
 * Timezone-safe check for whether a calendar event occurs on `dayKey` (`YYYY-MM-DD`) in `tz`.
 * Handles single-day and multi-day all-day events without UTC-midnight off-by-one shifts.
 */
export function eventOccursOnDay(e: CalEvent, dayKey: string, tz: string): boolean {
  if (e.allDay) {
    const startKey = e.startDate ?? e.start.toISOString().slice(0, 10);
    const endKey = e.endDate ?? e.end.toISOString().slice(0, 10);
    if (!startKey) return false;
    if (!endKey || endKey <= startKey) return dayKey === startKey;
    return dayKey >= startKey && dayKey < endKey;
  }
  return e.start.toLocaleDateString("en-CA", { timeZone: tz }) === dayKey;
}

const isCalendarQuota = (status: number, body: string) =>
  status === 429 || (status === 403 && /quota|rateLimitExceeded|userRateLimitExceeded/i.test(body));

async function get<T>(path: string, token: string): Promise<T> {
  const maxAttempts = 4;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (res.ok) return res.json();
    const text = await res.text();
    if (attempt < maxAttempts - 1 && isCalendarQuota(res.status, text)) {
      const retryAfter = Number(res.headers.get("retry-after"));
      const backoffMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 5000)
        : 400 * 2 ** attempt + Math.floor(Math.random() * 200);
      await new Promise((r) => setTimeout(r, backoffMs));
      continue;
    }
    throw new Error(`Google Calendar ${res.status}: ${text.slice(0, 300)}`);
  }
  throw new Error("Google Calendar 429: Quota exceeded");
}

export type CalendarInfo = { id: string; name: string; primary: boolean };

const cachedCalendarList = unstable_cache(
  async (userEmail: string, token: string) => {
    void userEmail;
    const { items } = await get<{
      items: { id: string; summary: string; summaryOverride?: string; primary?: boolean; timeZone?: string }[];
    }>("/users/me/calendarList", token);
    return items;
  },
  ["calendar-list"],
  { revalidate: 600, tags: ["calendar"] },
);

export const listCalendars = cache(async (token: string): Promise<CalendarInfo[]> => {
  const userEmail = (await getCurrentUserEmail()) ?? "";
  const items = await cachedCalendarList(userEmail, token);
  return items.map((c) => ({ id: c.id, name: c.summaryOverride ?? c.summary, primary: !!c.primary }));
});

// Calendars to show: the chosen ones that still exist, or all when no valid choice is saved.
export function pickCalendars<T extends { id: string }>(all: T[], selected: string[] | null | undefined): T[] {
  const chosen = selected?.length ? all.filter((c) => selected.includes(c.id)) : [];
  return chosen.length ? chosen : all;
}

export const primaryTz = cache(async (token: string): Promise<string> => {
  const userEmail = (await getCurrentUserEmail()) ?? "";
  const items = await cachedCalendarList(userEmail, token);
  return items.find((c) => c.primary)?.timeZone ?? "UTC";
});

// Hours covered by timed events, counting overlaps once.
export function busyHours(events: CalEvent[]): number {
  const iv = events
    .filter((e) => !e.allDay)
    .map((e) => [e.start.getTime(), e.end.getTime()])
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let end = -Infinity;
  for (const [s, e] of iv) {
    if (e <= end) continue;
    total += e - Math.max(s, end);
    end = e;
  }
  return total / 3_600_000;
}

async function fetchTimeline(token: string, nowIso: string, days: number, selected: string[] | null | undefined, userEmail: string) {
  const now = new Date(nowIso);
  const items = await cachedCalendarList(userEmail, token);
  const tz = items.find((c) => c.primary)?.timeZone ?? "UTC";
  const start = dayWindow(now, tz).start;
  const end = dayWindow(new Date(now.getTime() + (days - 1) * 86_400_000), tz).end;
  const windowDayKeys = Array.from({ length: days }, (_, i) =>
    new Date(now.getTime() + i * 86_400_000).toLocaleDateString("en-CA", { timeZone: tz }),
  );
  const q = `singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(start.toISOString())}&timeMax=${encodeURIComponent(end.toISOString())}`;
  // shortcut: a calendar that fails is skipped silently, so one bad calendar does not blank the whole day
  const lists = await Promise.all(
    pickCalendars(items, selected).map((c) =>
      get<{ items: GEvent[] }>(`/calendars/${encodeURIComponent(c.id)}/events?${q}`, token)
        .then((r) => r.items.filter((e) => e.status !== "cancelled").map((e) => toEvent(e, c.summary)))
        .catch(() => []),
    ),
  );
  // Google Calendar returns all-day events using UTC midnight overlap, which can include tomorrow's all-day event in UTC-3.
  const events = lists
    .flat()
    .filter((e) => !e.allDay || windowDayKeys.some((dk) => eventOccursOnDay(e, dk, tz)))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  return {
    tz,
    events: events.map((e) => ({ ...e, start: e.start.toISOString(), end: e.end.toISOString() })),
  };
}

const cachedTimeline = unstable_cache(
  async (userEmail: string, dayKey: string, days: number, selectedKey: string, token: string, nowIso: string, selected: string[] | null | undefined) => {
    void dayKey;
    void selectedKey;
    return fetchTimeline(token, nowIso, days, selected, userEmail);
  },
  ["calendar-timeline-v2"],
  { revalidate: 180, tags: ["calendar"] },
);

// Events from the start of today through the end of day `days` (1 = today only).
export const timeline = cache(async (token: string, now = new Date(), days = 1, selected?: string[] | null) => {
  const userEmail = (await getCurrentUserEmail()) ?? "";
  const dayKey = now.toISOString().slice(0, 10);
  const selectedKey = selected ? [...selected].sort().join(",") : "all";
  const raw = await cachedTimeline(userEmail, dayKey, days, selectedKey, token, now.toISOString(), selected);
  return {
    tz: raw.tz,
    events: raw.events.map((e) => ({ ...e, start: new Date(e.start), end: new Date(e.end) })),
  };
});

// Timed events of today still to end, as ISO strings, cached 60 s per user so the meeting banner
// in the shared layout does not call Google on every page. The browser keeps the countdown moving.
export async function upcomingTimed(token: string, selected: string[] | null) {
  const t = await timeline(token, new Date(), 1, selected);
  const now = Date.now();
  return t.events
    .filter((e) => !e.allDay && e.end.getTime() > now)
    .map((e) => ({ id: e.id, title: e.title, start: e.start.toISOString(), end: e.end.toISOString() }));
}

export type RecurrenceFrequency = "none" | "daily" | "weekdays" | "weekly" | "biweekly" | "monthly" | "yearly";

export type RecurrenceInput = {
  frequency: RecurrenceFrequency;
  byDays?: string[]; // ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]
  endMode?: "never" | "until" | "count";
  untilDate?: string; // YYYY-MM-DD
  count?: number;
};

const VALID_BYDAYS = new Set(["MO", "TU", "WE", "TH", "FR", "SA", "SU"]);

/**
 * Builds an RFC 5545 RRULE array for Google Calendar API, or undefined when non-recurring.
 */
export function buildRecurrenceRule(input: RecurrenceInput | null | undefined, allDay = false): string[] | undefined {
  if (!input || input.frequency === "none") return undefined;

  const parts: string[] = [];
  if (input.frequency === "daily") {
    parts.push("FREQ=DAILY");
  } else if (input.frequency === "weekdays") {
    parts.push("FREQ=WEEKLY", "BYDAY=MO,TU,WE,TH,FR");
  } else if (input.frequency === "weekly" || input.frequency === "biweekly") {
    parts.push("FREQ=WEEKLY");
    if (input.frequency === "biweekly") parts.push("INTERVAL=2");
    const cleanDays = (input.byDays ?? []).filter((d) => VALID_BYDAYS.has(d));
    if (cleanDays.length > 0) parts.push(`BYDAY=${cleanDays.join(",")}`);
  } else if (input.frequency === "monthly") {
    parts.push("FREQ=MONTHLY");
  } else if (input.frequency === "yearly") {
    parts.push("FREQ=YEARLY");
  } else {
    return undefined;
  }

  if (input.endMode === "until" && input.untilDate && /^\d{4}-\d{2}-\d{2}$/.test(input.untilDate)) {
    const compact = input.untilDate.replace(/-/g, "");
    parts.push(allDay ? `UNTIL=${compact}` : `UNTIL=${compact}T235959Z`);
  } else if (input.endMode === "count" && Number.isFinite(input.count) && (input.count ?? 0) >= 1) {
    parts.push(`COUNT=${Math.min(365, Math.max(1, Math.round(input.count!)))}`);
  }

  return [`RRULE:${parts.join(";")}`];
}

export async function createCalendarEvent(
  token: string,
  input: {
    title: string;
    description?: string;
    startIso?: string;
    endIso?: string;
    timeZone?: string;
    allDay?: boolean;
    startDate?: string; // YYYY-MM-DD
    endDate?: string;   // exclusive YYYY-MM-DD
    location?: string;
    attendees?: string[];
    recurrence?: string[];
    calendarId?: string;
  },
): Promise<{ id: string; link: string | null }> {
  const cal = encodeURIComponent(input.calendarId ?? "primary");
  const tz = input.timeZone?.trim() || "America/Sao_Paulo";
  const payload: Record<string, unknown> = {
    summary: input.title,
    description: input.description ?? "",
    start: input.allDay ? { date: input.startDate } : { dateTime: input.startIso, timeZone: tz },
    end: input.allDay ? { date: input.endDate } : { dateTime: input.endIso, timeZone: tz },
  };
  if (input.location?.trim()) {
    payload.location = input.location.trim();
  }
  if (input.attendees && input.attendees.length > 0) {
    payload.attendees = input.attendees.map((email) => ({ email }));
  }
  if (input.recurrence && input.recurrence.length > 0) {
    payload.recurrence = input.recurrence;
  }

  const res = await fetch(`${API}/calendars/${cal}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google Calendar ${res.status}: ${(await res.text()).slice(0, 300)}`);
  revalidateTag("calendar");
  const j = (await res.json()) as { id: string; htmlLink?: string };
  return { id: j.id, link: j.htmlLink ?? null };
}

export async function deleteCalendarEvent(token: string, eventId: string, calendarId = "primary"): Promise<void> {
  const res = await fetch(`${API}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok && res.status !== 404) throw new Error(`Google Calendar ${res.status}: ${(await res.text()).slice(0, 300)}`);
  revalidateTag("calendar");
}
