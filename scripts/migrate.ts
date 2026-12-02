import { neon } from "@neondatabase/serverless";

async function migrate() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL não configurada.");
  }
  const sql = neon(url);

  await sql`ALTER TABLE emails ADD COLUMN IF NOT EXISTS user_email text NOT NULL DEFAULT ''`;
  await sql`CREATE INDEX IF NOT EXISTS emails_user_idx ON emails (user_email, received_at DESC)`;

  await sql`
    CREATE TABLE IF NOT EXISTS finance_transactions (
      id text PRIMARY KEY,
      user_email text NOT NULL,
      type text NOT NULL,
      scope text NOT NULL DEFAULT 'pf',
      title text NOT NULL,
      amount_cents integer NOT NULL,
      category text NOT NULL,
      tx_date text NOT NULL,
      status text NOT NULL DEFAULT 'paid',
      payment_method text NOT NULL DEFAULT 'pix',
      is_recurring boolean NOT NULL DEFAULT false,
      recurrence_group_id text,
      notes text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  await sql`ALTER TABLE finance_transactions ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'pf'`;
  await sql`ALTER TABLE finance_transactions ADD COLUMN IF NOT EXISTS is_recurring boolean NOT NULL DEFAULT false`;
  await sql`ALTER TABLE finance_transactions ADD COLUMN IF NOT EXISTS recurrence_group_id text`;
  await sql`
    CREATE INDEX IF NOT EXISTS finance_transactions_user_date_idx
    ON finance_transactions (user_email, tx_date DESC, created_at DESC)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS finance_settings (
      user_email text PRIMARY KEY,
      monthly_budget_cents integer NOT NULL DEFAULT 0,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;

  console.log("Migrations applied successfully.");
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
