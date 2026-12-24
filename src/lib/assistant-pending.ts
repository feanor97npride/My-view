// Actions the assistant proposed, kept on the server until the user decides. The browser only gets an
// id: it cannot change what will run, and each proposal can be used once.
import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import type { PreparedAction } from "./assistant-tools";

const TTL_MS = 15 * 60_000;
const keyOf = (email: string) => `${email.trim().toLowerCase()}:assistant_pending`;
const db = () => neon(process.env.DATABASE_URL ?? "");

export type Pending = { id: string; expiresAt: number; actions: PreparedAction[] };

// A new proposal replaces the previous one; no actions = discard it.
export async function savePending(email: string, actions: PreparedAction[], now = Date.now()): Promise<Pending | null> {
  const sql = db();
  if (actions.length === 0) {
    await sql`DELETE FROM preferences WHERE key = ${keyOf(email)}`;
    return null;
  }
  const pending: Pending = { id: randomUUID(), expiresAt: now + TTL_MS, actions };
  await sql`
    INSERT INTO preferences (key, value) VALUES (${keyOf(email)}, ${JSON.stringify(pending)}::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
  return pending;
}

export async function readPending(email: string, now = Date.now()): Promise<Pending | null> {
  const rows = await db()`SELECT value FROM preferences WHERE key = ${keyOf(email)}`;
  const p = rows[0]?.value as Pending | undefined;
  return p && p.expiresAt > now ? p : null;
}

// Removes and returns the proposal in one statement, so a double click runs it only once.
export async function claimPending(email: string, id: string, now = Date.now()): Promise<Pending | null> {
  const rows = await db()`
    DELETE FROM preferences WHERE key = ${keyOf(email)} AND value->>'id' = ${id} RETURNING value`;
  const p = rows[0]?.value as Pending | undefined;
  return p && p.expiresAt > now ? p : null;
}

export const pendingView = (p: Pending | null) =>
  p ? { id: p.id, actions: p.actions.map(({ label, details }) => ({ label, ...(details ? { details } : {}) })) } : null;
