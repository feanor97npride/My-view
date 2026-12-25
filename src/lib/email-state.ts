// What the portal knows about each e-mail between two Gmail reads (table `emails`). The Gmail answer is
// cached for minutes, so actions are recorded here and laid over it.
import { neon } from "@neondatabase/serverless";
import { ensureCoreSchema } from "./schema";

let ready: Promise<unknown> | null = null;

export async function emailsDb() {
  const sql = neon(process.env.DATABASE_URL ?? "");
  ready ??= ensureCoreSchema(sql).catch((e) => {
    ready = null; // try again on the next call
    throw e;
  });
  await ready;
  return sql;
}

export type EmailState = { unread: boolean; category: string; inInbox: boolean | null }; // null = not known yet

export async function readEmailStates(userEmail: string, ids: string[]): Promise<Map<string, EmailState>> {
  if (ids.length === 0) return new Map();
  const sql = await emailsDb();
  const rows = await sql`
    SELECT id, unread, category, in_inbox FROM emails
    WHERE id = ANY(${ids}) AND (user_email = ${userEmail} OR user_email = '')`;
  return new Map(
    rows.map((r) => [String(r.id), { unread: Boolean(r.unread), category: String(r.category ?? ""), inInbox: r.in_inbox as boolean | null }]),
  );
}

export async function saveInInbox(userEmail: string, ids: string[], inInbox: boolean): Promise<void> {
  if (ids.length === 0) return;
  const sql = await emailsDb();
  await sql`
    UPDATE emails SET in_inbox = ${inInbox}, updated_at = now()
    WHERE id = ANY(${ids}) AND (user_email = ${userEmail} OR user_email = '')`;
}

const KEEP_DAYS = 90; // also stated in the privacy policy
let lastCleanup = 0;

// Deletes the sender and subject of e-mails older than KEEP_DAYS, for every account; Gmail is not touched.
// Rows seen in the last day stay: they are still in someone's queue, and would only be classified (and paid for) again.
export async function dropOldEmails(now = Date.now()): Promise<number> {
  if (now - lastCleanup < 6 * 60 * 60_000) return 0;
  const sql = await emailsDb();
  const rows = await sql`
    DELETE FROM emails
    WHERE received_at < now() - make_interval(days => ${KEEP_DAYS}::int) AND updated_at < now() - interval '1 day'
    RETURNING id`;
  lastCleanup = now;
  return rows.length;
}

// Number shown on the menu: unread e-mails that need action and were not archived.
export async function countUnreadAction(userEmail: string): Promise<number> {
  const sql = await emailsDb();
  const rows = await sql`
    SELECT COUNT(*)::int AS n FROM emails
    WHERE unread AND category IN ('acao', 'seguranca')
      AND in_inbox IS DISTINCT FROM false
      AND received_at > now() - interval '7 days'
      AND user_email = ${userEmail}`;
  return Number(rows[0]?.n ?? 0);
}
