// Phone and desktop notifications (Web Push). Each browser that turns them on is one row, owned by one account.
import { neon } from "@neondatabase/serverless";
import { sendNotification } from "web-push";
import { logError } from "./logger";
import type { PushMessage, PushTarget } from "./push-model";
import { ensurePushSchema } from "./schema";

const MAX_DEVICES = 10;

const sql = () => neon(process.env.DATABASE_URL ?? "");
let ready: Promise<unknown> | null = null;
const ensure = () => {
  ready ??= ensurePushSchema(sql()).catch((e) => {
    ready = null; // try again on the next call
    throw e;
  });
  return ready;
};

// Null until the keys are set on the server.
export function pushKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: process.env.VAPID_SUBJECT?.trim() || "https://www.mvasolutions.online/" };
}

export async function saveSubscription(email: string, s: PushTarget): Promise<void> {
  await ensure();
  await sql()`
    INSERT INTO push_subscriptions (endpoint, user_email, p256dh, auth)
    VALUES (${s.endpoint}, ${email}, ${s.keys.p256dh}, ${s.keys.auth})
    ON CONFLICT (endpoint) DO UPDATE SET user_email = EXCLUDED.user_email, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`;
  // Old browsers that never turned it off do not pile up.
  await sql()`
    DELETE FROM push_subscriptions WHERE user_email = ${email} AND endpoint NOT IN (
      SELECT endpoint FROM push_subscriptions WHERE user_email = ${email} ORDER BY created_at DESC LIMIT ${MAX_DEVICES})`;
}

export async function deleteSubscription(email: string, endpoint: string): Promise<void> {
  await ensure();
  await sql()`DELETE FROM push_subscriptions WHERE endpoint = ${endpoint} AND user_email = ${email}`;
}

export async function listSubscriptions(email?: string): Promise<(PushTarget & { email: string; lastSentDay: string })[]> {
  await ensure();
  const rows = email
    ? await sql()`SELECT endpoint, user_email, p256dh, auth, last_sent_day FROM push_subscriptions WHERE user_email = ${email}`
    : await sql()`SELECT endpoint, user_email, p256dh, auth, last_sent_day FROM push_subscriptions`;
  return rows.map((r) => ({
    endpoint: String(r.endpoint),
    email: String(r.user_email),
    keys: { p256dh: String(r.p256dh), auth: String(r.auth) },
    lastSentDay: String(r.last_sent_day ?? ""),
  }));
}

export async function markSent(endpoint: string, day: string): Promise<void> {
  await sql()`UPDATE push_subscriptions SET last_sent_day = ${day} WHERE endpoint = ${endpoint}`;
}

export type Send = (target: PushTarget, message: PushMessage) => Promise<boolean>;

// True when the push service accepted it. A subscription it no longer knows is removed.
export const sendPush: Send = async (target, message) => {
  const vapidDetails = pushKeys();
  if (!vapidDetails) return false;
  try {
    await sendNotification({ endpoint: target.endpoint, keys: target.keys }, JSON.stringify(message), {
      vapidDetails,
      TTL: 12 * 60 * 60, // a phone that was off for longer gets the next day's notice instead
      timeout: 10_000,
    });
    return true;
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) await sql()`DELETE FROM push_subscriptions WHERE endpoint = ${target.endpoint}`;
    else logError("push", "Falha ao enviar notificação", err);
    return false;
  }
};
