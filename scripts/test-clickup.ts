// Run: node --experimental-strip-types --no-warnings scripts/test-clickup.ts
import assert from "node:assert/strict";
import { bucketOf, canonicalStatus, countByDay } from "../src/lib/clickup.ts";

const SP = "America/Sao_Paulo";
const sp = (d: number, hhmm = "09:00") => new Date(`2026-11-${d}T${hhmm}:00-03:00`);
const now = sp(16, "10:00");

assert.equal(bucketOf(null, now, SP), "nodate");
assert.equal(bucketOf(sp(15), now, SP), "overdue");
assert.equal(bucketOf(sp(16, "23:00"), now, SP), "today");
assert.equal(bucketOf(sp(18), now, SP), "week");
assert.equal(bucketOf(sp(23), now, SP), "week");
assert.equal(bucketOf(sp(24), now, SP), "later");

// After 21h in Brasília the UTC clock is already on the next day: "today" must not move with it
const night = sp(16, "22:30");
assert.equal(bucketOf(sp(16), night, SP), "today");
assert.equal(bucketOf(sp(17), night, SP), "week");
assert.equal(bucketOf(sp(15, "23:30"), night, SP), "overdue");
// A task due today (saved at 09:00 local) stays "today" all day and is overdue from the next one
assert.equal(bucketOf(sp(16), sp(17, "00:01"), SP), "overdue");

// countByDay: 3 days ending 16 Nov in Sao Paulo (UTC-3), zero-filled, oldest first
const days = countByDay(
  [new Date("2026-11-16T12:00:00Z"), new Date("2026-11-16T14:00:00Z"), new Date("2026-11-15T03:30:00Z"), new Date("2026-11-15T01:00:00Z"), new Date("2026-10-01T00:00:00Z")],
  3,
  "America/Sao_Paulo",
  new Date("2026-11-16T15:00:00Z"),
);
assert.deepEqual(days, [{ day: "2026-11-14", n: 1 }, { day: "2026-11-15", n: 1 }, { day: "2026-11-16", n: 2 }]);

assert.equal(canonicalStatus("In Progress"), "Em andamento");
assert.equal(canonicalStatus("em progresso"), "Em andamento");
assert.equal(canonicalStatus(" pendente "), "A fazer");
assert.equal(canonicalStatus("to do"), "A fazer");
assert.equal(canonicalStatus("eu - pendente"), "A fazer");
assert.equal(canonicalStatus("on hold"), "on hold");

console.log("clickup: ok");
