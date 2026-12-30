// Single definition of the database schema. Used by scripts/migrate.ts and, as a safety net, by the
// modules that create their own tables on first use. Every statement can run again without harm.
import type { NeonQueryFunction } from "@neondatabase/serverless";

type Sql = NeonQueryFunction<false, false>;

export async function ensureCoreSchema(sql: Sql): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS preferences (
      key text PRIMARY KEY,
      value jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS emails (
      id text PRIMARY KEY,
      sender text NOT NULL,
      subject text NOT NULL,
      received_at timestamptz NOT NULL,
      unread boolean NOT NULL DEFAULT false,
      category text NOT NULL,
      classified_by text,
      user_email text NOT NULL DEFAULT '',
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
  await sql`ALTER TABLE emails ADD COLUMN IF NOT EXISTS user_email text NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE emails ADD COLUMN IF NOT EXISTS in_inbox boolean`; // null = not known yet
  await sql`CREATE INDEX IF NOT EXISTS emails_user_idx ON emails (user_email, received_at DESC)`;
}

export async function ensureLinksSchema(sql: Sql): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS email_links (
      task_id text PRIMARY KEY,
      email_id text NOT NULL,
      thread_id text NOT NULL,
      subject text NOT NULL,
      user_email text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
  await sql`ALTER TABLE email_links ADD COLUMN IF NOT EXISTS user_email text NOT NULL DEFAULT ''`;
}

export async function ensurePushSchema(sql: Sql): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint text PRIMARY KEY,
      user_email text NOT NULL,
      p256dh text NOT NULL,
      auth text NOT NULL,
      last_sent_day text,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_email)`;
}

export async function ensureFinanceSchema(sql: Sql): Promise<void> {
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
    )`;
  await sql`ALTER TABLE finance_transactions ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'pf'`;
  await sql`ALTER TABLE finance_transactions ADD COLUMN IF NOT EXISTS is_recurring boolean NOT NULL DEFAULT false`;
  await sql`ALTER TABLE finance_transactions ADD COLUMN IF NOT EXISTS recurrence_group_id text`;
  await sql`
    CREATE INDEX IF NOT EXISTS finance_transactions_user_date_idx
    ON finance_transactions (user_email, tx_date DESC, created_at DESC)`;
  // Series without an end date: months are created on demand (see extendOpenSeries).
  await sql`
    CREATE TABLE IF NOT EXISTS finance_series (
      id text PRIMARY KEY,
      user_email text NOT NULL,
      start_date text NOT NULL,
      generated_months integer NOT NULL,
      active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS finance_series_user_idx ON finance_series (user_email) WHERE active`;
  await sql`
    CREATE TABLE IF NOT EXISTS finance_settings (
      user_email text PRIMARY KEY,
      monthly_budget_cents integer NOT NULL DEFAULT 0,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
}
