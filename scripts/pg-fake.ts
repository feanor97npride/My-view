// Test helper: answers the Neon HTTP driver with an in-memory Postgres (PGlite), so the real
// queries in src/lib run against a real SQL engine without a network or a database account.
import { PGlite } from "@electric-sql/pglite";
import { neonConfig } from "@neondatabase/serverless";

type Query = { query: string; params: unknown[] };

export async function startFakeNeon() {
  const db = new PGlite();
  const state = { failOn: null as RegExp | null };
  const run = async (exec: Pick<PGlite, "query">, q: Query) => {
    if (state.failOn?.test(`${q.query} ${JSON.stringify(q.params)}`)) throw new Error("falha simulada");
    const r = await exec.query(q.query, q.params, {
      rowMode: "array",
      // Neon sends every value as text and lets the driver convert it.
      parsers: new Proxy({}, { get: () => (v: string) => v, has: () => true }),
    });
    return { command: "", rowCount: r.rows.length, rowAsArray: true, fields: r.fields, rows: r.rows };
  };
  neonConfig.fetchFunction = async (_url: string, init: { body: string }) => {
    const body = JSON.parse(init.body) as Query | { queries: Query[] };
    try {
      if ("queries" in body) {
        const results = await db.transaction(async (tx) => {
          const out = [];
          for (const q of body.queries) out.push(await run(tx as unknown as PGlite, q));
          return out;
        });
        return Response.json({ results });
      }
      return Response.json(await run(db, body));
    } catch (err) {
      return Response.json({ message: (err as Error).message }, { status: 400 });
    }
  };
  process.env.DATABASE_URL = "postgresql://u:p@ep-teste.neon.tech/db";
  return { db, state };
}
