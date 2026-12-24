// Run: node --experimental-strip-types --no-warnings scripts/test-calendar.ts
import assert from "node:assert/strict";
import { buildRecurrenceRule, busyHours, dayWindow, eventOccursOnDay, pickCalendars, timelineSlot, toEvent } from "../src/lib/calendar.ts";

// Cache slot: stable for 3 minutes, and never crosses local midnight (even with 45-minute offsets)
const slot = (s: string) => timelineSlot(new Date(s)).toISOString();
assert.equal(slot("2026-11-16T15:00:00.001Z"), slot("2026-11-16T15:02:59.999Z"));
assert.notEqual(slot("2026-11-16T15:02:59Z"), slot("2026-11-16T15:03:00Z"));
assert.equal(slot("2026-11-17T03:00:01Z"), "2026-11-17T03:00:00.000Z"); // midnight in Sao Paulo
assert.equal(slot("2026-11-16T18:15:01Z"), "2026-11-16T18:15:00.000Z"); // midnight in Kathmandu

// Sao Paulo (UTC-3, no DST): 12:00 local on 16 Nov = 15:00Z
let w = dayWindow(new Date("2026-11-16T15:00:00Z"), "America/Sao_Paulo");
assert.equal(w.start.toISOString(), "2026-11-16T03:00:00.000Z");
assert.equal(w.end.toISOString(), "2026-11-17T03:00:00.000Z");

// Tokyo (UTC+9): 20:00Z on 16 Nov is already 05:00 on 17 Nov locally
w = dayWindow(new Date("2026-11-16T20:00:00Z"), "Asia/Tokyo");
assert.equal(w.start.toISOString(), "2026-11-16T15:00:00.000Z");
assert.equal(w.end.toISOString(), "2026-11-17T15:00:00.000Z");

const timed = toEvent({ id: "a", summary: "Reunião", start: { dateTime: "2026-11-16T10:00:00-03:00" }, end: { dateTime: "2026-11-16T11:00:00-03:00" } }, "Trabalho");
assert.equal(timed.allDay, false);
assert.equal(timed.title, "Reunião");

const allDay = toEvent({ id: "b", start: { date: "2026-11-16" }, end: { date: "2026-11-17" } }, "Pessoal");
assert.equal(allDay.allDay, true);
assert.equal(allDay.title, "(sem título)");
assert.equal(allDay.startDate, "2026-11-16");
assert.equal(allDay.endDate, "2026-11-17");

// All-day events in America/Sao_Paulo (UTC-3) must NOT shift to the previous day
assert.equal(eventOccursOnDay(allDay, "2026-11-15", "America/Sao_Paulo"), false);
assert.equal(eventOccursOnDay(allDay, "2026-11-16", "America/Sao_Paulo"), true);
assert.equal(eventOccursOnDay(allDay, "2026-11-17", "America/Sao_Paulo"), false);

// Multi-day all-day event (exclusive end date 2026-12-08 covers 05, 06, 07)
const multiDay = toEvent({ id: "m", summary: "Viagem", start: { date: "2026-12-05" }, end: { date: "2026-12-08" } }, "Pessoal");
assert.equal(eventOccursOnDay(multiDay, "2026-12-04", "America/Sao_Paulo"), false);
assert.equal(eventOccursOnDay(multiDay, "2026-12-05", "America/Sao_Paulo"), true);
assert.equal(eventOccursOnDay(multiDay, "2026-12-06", "America/Sao_Paulo"), true);
assert.equal(eventOccursOnDay(multiDay, "2026-12-07", "America/Sao_Paulo"), true);
assert.equal(eventOccursOnDay(multiDay, "2026-12-08", "America/Sao_Paulo"), false);

// busyHours counts overlaps once: 10-12 + 11-13 + 14-15 = 3h + 1h = 4h
const ev = (s: string, e: string, allDay = false) => ({ id: s, title: "x", calendar: "c", start: new Date(s), end: new Date(e), allDay, link: null });
assert.equal(busyHours([ev("2026-11-16T10:00:00Z", "2026-11-16T12:00:00Z"), ev("2026-11-16T11:00:00Z", "2026-11-16T13:00:00Z"), ev("2026-11-16T14:00:00Z", "2026-11-16T15:00:00Z")]), 4);
assert.equal(busyHours([ev("2026-11-16T00:00:00Z", "2026-11-17T00:00:00Z", true)]), 0); // all-day does not count
assert.equal(busyHours([]), 0);

// pickCalendars: chosen ones that still exist; falls back to all when nothing valid is saved
const cals = [{ id: "a" }, { id: "b" }, { id: "c" }];
assert.deepEqual(pickCalendars(cals, ["a", "c"]), [{ id: "a" }, { id: "c" }]);
assert.deepEqual(pickCalendars(cals, null), cals);
assert.deepEqual(pickCalendars(cals, []), cals);
assert.deepEqual(pickCalendars(cals, ["gone"]), cals); // saved id no longer exists -> show all, never blank

// toEvent keeps the Google Calendar link, or null when the API gives none
const linked = toEvent({ id: "c", start: { dateTime: "2026-11-16T10:00:00-03:00" }, end: { dateTime: "2026-11-16T11:00:00-03:00" }, htmlLink: "https://www.google.com/calendar/event?eid=abc" }, "X");
assert.equal(linked.link, "https://www.google.com/calendar/event?eid=abc");
assert.equal(timed.link, null);

// buildRecurrenceRule: RFC 5545 RRULE generation for recurring events
assert.equal(buildRecurrenceRule(null), undefined);
assert.equal(buildRecurrenceRule({ frequency: "none" }), undefined);
assert.deepEqual(buildRecurrenceRule({ frequency: "weekly", byDays: ["TH"] }), ["RRULE:FREQ=WEEKLY;BYDAY=TH"]);
assert.deepEqual(
  buildRecurrenceRule({ frequency: "biweekly", byDays: ["TU", "TH", "INVALID"], endMode: "count", count: 10 }),
  ["RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;COUNT=10"],
);
assert.deepEqual(
  buildRecurrenceRule({ frequency: "weekdays", endMode: "until", untilDate: "2026-12-31" }, false),
  ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20261231T235959Z"],
);
assert.deepEqual(
  buildRecurrenceRule({ frequency: "weekdays", endMode: "until", untilDate: "2026-12-31" }, true),
  ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20261231"],
);
assert.deepEqual(buildRecurrenceRule({ frequency: "daily" }), ["RRULE:FREQ=DAILY"]);
assert.deepEqual(buildRecurrenceRule({ frequency: "monthly" }), ["RRULE:FREQ=MONTHLY"]);
assert.deepEqual(buildRecurrenceRule({ frequency: "yearly" }), ["RRULE:FREQ=YEARLY"]);

console.log("calendar: ok");
