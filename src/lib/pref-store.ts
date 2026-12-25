// Changes one saved preference without losing what another tab, device or the assistant saved meanwhile.
import { neon } from "@neondatabase/serverless";

const MAX_ATTEMPTS = 12;

/**
 * Reads the value straight from the database, applies `change` and saves only if nobody changed it in
 * between; otherwise starts over with the new value, so `change` may run more than once.
 * `change` returns null to leave everything as it is. `withLegacy` also reads the old key without the account prefix.
 */
export async function mutatePref<T>(email: string, key: string, withLegacy: boolean, change: (current: unknown) => T | null): Promise<T | null> {
  const sql = neon(process.env.DATABASE_URL ?? "");
  const scoped = `${email}:${key}`;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, Math.random() * 25 * attempt));
    const rows = await sql`SELECT key, value::text AS raw FROM preferences WHERE key = ${scoped} OR (${withLegacy}::boolean AND key = ${key})`;
    const own = rows.find((r) => r.key === scoped);
    const source = own ?? rows[0];
    const next = change(source ? JSON.parse(source.raw as string) : undefined);
    if (next === null) return null;
    const json = JSON.stringify(next);
    const saved = own
      ? await sql`UPDATE preferences SET value = ${json}::jsonb, updated_at = now() WHERE key = ${scoped} AND value = ${own.raw}::jsonb RETURNING key`
      : await sql`INSERT INTO preferences (key, value) VALUES (${scoped}, ${json}::jsonb) ON CONFLICT (key) DO NOTHING RETURNING key`;
    if (saved.length > 0) return next;
  }
  throw new Error("Não foi possível salvar agora. Tente de novo.");
}
