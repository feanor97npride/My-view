import assert from "node:assert/strict";
import { neon } from "@neondatabase/serverless";
import { dropOldEmails, emailsDb } from "../src/lib/email-state";
import { appendNote, mergeNotes } from "../src/lib/notes-merge";
import { mutatePref } from "../src/lib/pref-store";
import { ensureCoreSchema } from "../src/lib/schema";
import { startFakeNeon } from "./pg-fake";

const ana = "ana@x.com";
const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

async function main() {
  const { db, state } = await startFakeNeon();
  await ensureCoreSchema(neon(process.env.DATABASE_URL!));
  const read = async (key: string) => (await db.query<{ value: unknown }>("SELECT value FROM preferences WHERE key = $1", [key])).rows[0]?.value;

  // Simultaneous changes are all kept, including the very first one
  await Promise.all(Array.from({ length: 6 }, (_, i) => mutatePref(ana, "lista", false, (v) => [...list(v), `i${i}`])));
  assert.deepEqual((await read(`${ana}:lista`) as string[]).sort(), ["i0", "i1", "i2", "i3", "i4", "i5"]);
  assert.equal(await read("bia@x.com:lista"), undefined);

  // null leaves the saved value alone; a failed read never replaces it
  assert.equal(await mutatePref(ana, "lista", false, () => null), null);
  state.failOn = /SELECT key/;
  await assert.rejects(mutatePref(ana, "lista", false, () => []));
  state.failOn = null;
  assert.equal((await read(`${ana}:lista`) as string[]).length, 6);

  // The old key without prefix is the starting point only when allowed, and stays untouched
  await db.query(`INSERT INTO preferences (key, value) VALUES ('notas', '"antiga"')`);
  assert.equal(await mutatePref("bia@x.com", "notas", false, (v) => v ?? "vazio"), "vazio");
  assert.equal(await mutatePref(ana, "notas", true, (v) => `${v}+1`), "antiga+1");
  assert.equal(await mutatePref(ana, "notas", true, (v) => `${v}+2`), "antiga+1+2");
  assert.equal(await read("notas"), "antiga");

  // Notes: nothing added in either place is lost
  assert.equal(mergeNotes("a", "a\nb", "a"), "a\nb");
  assert.equal(mergeNotes("a", "a", "a\nc"), "a\nc");
  assert.equal(mergeNotes("a", "a\nb", "a\n- c"), "a\nb\n- c");
  assert.equal(mergeNotes("a\nx", "a", "a\nx\nc"), "a\nc"); // x was deleted here on purpose
  assert.equal(mergeNotes("a", "", "a\nc"), "c");
  assert.equal(mergeNotes("- leite", "- leite\nb", "- leite\n- leite"), "- leite\nb\n- leite"); // the same line added twice
  assert.equal(mergeNotes("a", "a1", "a2"), "a1\na2"); // same line edited in both: keeps both
  assert.equal(appendNote("", "x"), "- x");
  assert.equal(appendNote("a\n", "x"), "a\n- x");

  // Cleanup: only old rows nobody has seen for a day, at most once every 6 hours
  await emailsDb();
  const add = (id: string, received: string, seen: string) =>
    db.query(`INSERT INTO emails (id, sender, subject, received_at, category, user_email, updated_at) VALUES ($1, 's', 'a', now() - $2::interval, 'acao', $3, now() - $4::interval)`, [id, received, ana, seen]);
  await add("velho", "91 days", "3 days");
  await add("velho-na-fila", "200 days", "1 hour");
  await add("recente", "89 days", "80 days");
  const t0 = Date.now();
  assert.equal(await dropOldEmails(t0), 1);
  assert.deepEqual((await db.query<{ id: string }>("SELECT id FROM emails ORDER BY id")).rows.map((r) => r.id), ["recente", "velho-na-fila"]);
  await add("velho2", "91 days", "3 days");
  assert.equal(await dropOldEmails(t0 + 60_000), 0);
  assert.equal(await dropOldEmails(t0 + 6 * 60 * 60_000), 1);
  console.log("prefs-db: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
