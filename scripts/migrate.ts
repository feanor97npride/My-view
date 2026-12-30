// Run: DATABASE_URL=... npx tsx scripts/migrate.ts  (safe to run again)
import { neon } from "@neondatabase/serverless";
import { ensureCoreSchema, ensureFinanceSchema, ensureLinksSchema, ensurePushSchema } from "../src/lib/schema";

async function migrate() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL não configurada.");
  }
  const sql = neon(url);
  await ensureCoreSchema(sql);
  await ensureLinksSchema(sql);
  await ensureFinanceSchema(sql);
  await ensurePushSchema(sql);
  console.log("Migrations applied successfully.");
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
