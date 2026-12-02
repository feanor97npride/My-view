import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";
import {
  addMonthsToDate,
  shiftMonthKey,
  type FinanceScope,
  type FinanceStatus,
  type FinanceTransaction,
  type FinanceType,
  type PaymentMethod,
} from "./finance-model";

let tablesEnsured = false;

function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL não configurada.");
  return neon(url);
}

export async function ensureFinanceTables(): Promise<void> {
  if (tablesEnsured) return;
  const sql = getSql();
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
  tablesEnsured = true;
}

function mapRow(r: Record<string, unknown>): FinanceTransaction {
  return {
    id: String(r.id),
    type: r.type === "income" ? "income" : "expense",
    scope: r.scope === "pj" ? "pj" : "pf",
    title: String(r.title ?? ""),
    amountCents: Number(r.amount_cents ?? 0),
    category: String(r.category ?? "outros_despesa"),
    date: String(r.tx_date ?? ""),
    status: r.status === "pending" ? "pending" : "paid",
    paymentMethod: (String(r.payment_method ?? "pix") as PaymentMethod) || "pix",
    isRecurring: Boolean(r.is_recurring),
    recurrenceGroupId: r.recurrence_group_id ? String(r.recurrence_group_id) : null,
    notes: String(r.notes ?? ""),
    createdAt: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
  };
}

/**
 * Loads transactions covering the 6-month window ending at `monthKey` (inclusive),
 * so both the selected month and the 6-month trend chart are populated in a single query.
 */
export async function loadFinanceWindow(
  userEmail: string,
  monthKey: string,
): Promise<{ transactions: FinanceTransaction[]; budgetCents: number }> {
  await ensureFinanceTables();
  const sql = getSql();
  const startMonth = shiftMonthKey(monthKey, -5);
  const startDate = `${startMonth}-01`;
  const endDate = `${monthKey}-31`;

  const [txRows, settingsRows] = await Promise.all([
    sql`
      SELECT id, type, scope, title, amount_cents, category, tx_date, status, payment_method, is_recurring, recurrence_group_id, notes, created_at
      FROM finance_transactions
      WHERE user_email = ${userEmail}
        AND tx_date >= ${startDate}
        AND tx_date <= ${endDate}
      ORDER BY tx_date DESC, created_at DESC
    `,
    sql`
      SELECT monthly_budget_cents
      FROM finance_settings
      WHERE user_email = ${userEmail}
      LIMIT 1
    `,
  ]);

  const budgetCents = settingsRows.length > 0 ? Number(settingsRows[0].monthly_budget_cents ?? 0) : 0;
  return {
    transactions: txRows.map((r) => mapRow(r as Record<string, unknown>)),
    budgetCents: Number.isFinite(budgetCents) && budgetCents > 0 ? budgetCents : 0,
  };
}

export type CreateTransactionInput = {
  type: FinanceType;
  scope?: FinanceScope;
  title: string;
  amountCents: number;
  category: string;
  date: string;
  status: FinanceStatus;
  paymentMethod: PaymentMethod;
  isRecurring?: boolean;
  notes?: string;
  repeatMonths?: number; // 1..24
};

export async function createFinanceTransactions(
  userEmail: string,
  input: CreateTransactionInput,
): Promise<FinanceTransaction[]> {
  await ensureFinanceTables();
  const sql = getSql();
  const isRecurring = Boolean(input.isRecurring);
  const defaultMonths = isRecurring ? 12 : 1;
  const repeat = Math.min(24, Math.max(1, Math.round(input.repeatMonths ?? defaultMonths)));
  const scope: FinanceScope = input.scope === "pj" ? "pj" : "pf";
  const groupId = isRecurring || repeat > 1 ? crypto.randomUUID() : null;
  const created: FinanceTransaction[] = [];

  for (let i = 0; i < repeat; i++) {
    const id = crypto.randomUUID();
    const txDate = i === 0 ? input.date : addMonthsToDate(input.date, i);
    // Keep clean title for fixed recurring items; add (1/N) only for non-recurring installments
    const title = !isRecurring && repeat > 1 ? `${input.title} (${i + 1}/${repeat})` : input.title;
    const status: FinanceStatus = i === 0 ? input.status : "pending";
    const notes = (input.notes ?? "").trim();

    const rows = await sql`
      INSERT INTO finance_transactions (
        id, user_email, type, scope, title, amount_cents, category, tx_date, status, payment_method, is_recurring, recurrence_group_id, notes
      )
      VALUES (
        ${id}, ${userEmail}, ${input.type}, ${scope}, ${title}, ${input.amountCents}, ${input.category}, ${txDate}, ${status}, ${input.paymentMethod}, ${isRecurring}, ${groupId}, ${notes}
      )
      RETURNING id, type, scope, title, amount_cents, category, tx_date, status, payment_method, is_recurring, recurrence_group_id, notes, created_at
    `;
    if (rows[0]) {
      created.push(mapRow(rows[0] as Record<string, unknown>));
    }
  }

  return created;
}

export type UpdateTransactionPatch = Partial<{
  type: FinanceType;
  scope: FinanceScope;
  title: string;
  amountCents: number;
  category: string;
  date: string;
  status: FinanceStatus;
  paymentMethod: PaymentMethod;
  isRecurring: boolean;
  notes: string;
}>;

export async function updateFinanceTransaction(
  userEmail: string,
  id: string,
  patch: UpdateTransactionPatch,
): Promise<FinanceTransaction | null> {
  await ensureFinanceTables();
  const sql = getSql();
  const existingRows = await sql`
    SELECT id, type, scope, title, amount_cents, category, tx_date, status, payment_method, is_recurring, recurrence_group_id, notes, created_at
    FROM finance_transactions
    WHERE id = ${id} AND user_email = ${userEmail}
    LIMIT 1
  `;
  if (existingRows.length === 0) return null;
  const cur = mapRow(existingRows[0] as Record<string, unknown>);

  const next = {
    type: patch.type ?? cur.type,
    scope: patch.scope ?? cur.scope,
    title: patch.title !== undefined ? patch.title : cur.title,
    amountCents: patch.amountCents !== undefined ? patch.amountCents : cur.amountCents,
    category: patch.category !== undefined ? patch.category : cur.category,
    date: patch.date !== undefined ? patch.date : cur.date,
    status: patch.status ?? cur.status,
    paymentMethod: patch.paymentMethod ?? cur.paymentMethod,
    isRecurring: patch.isRecurring !== undefined ? patch.isRecurring : cur.isRecurring,
    notes: patch.notes !== undefined ? patch.notes : cur.notes,
  };

  const rows = await sql`
    UPDATE finance_transactions
    SET
      type = ${next.type},
      scope = ${next.scope},
      title = ${next.title},
      amount_cents = ${next.amountCents},
      category = ${next.category},
      tx_date = ${next.date},
      status = ${next.status},
      payment_method = ${next.paymentMethod},
      is_recurring = ${next.isRecurring},
      notes = ${next.notes}
    WHERE id = ${id} AND user_email = ${userEmail}
    RETURNING id, type, scope, title, amount_cents, category, tx_date, status, payment_method, is_recurring, recurrence_group_id, notes, created_at
  `;
  return rows[0] ? mapRow(rows[0] as Record<string, unknown>) : null;
}

export async function deleteFinanceTransaction(
  userEmail: string,
  id: string,
  deleteFutureSeries = false,
): Promise<{ deletedCount: number; deletedIds: string[] }> {
  await ensureFinanceTables();
  const sql = getSql();

  if (deleteFutureSeries) {
    const targetRows = await sql`
      SELECT id, tx_date, recurrence_group_id
      FROM finance_transactions
      WHERE id = ${id} AND user_email = ${userEmail}
      LIMIT 1
    `;
    if (targetRows.length === 0) return { deletedCount: 0, deletedIds: [] };
    const groupId = targetRows[0].recurrence_group_id ? String(targetRows[0].recurrence_group_id) : null;
    const txDate = String(targetRows[0].tx_date ?? "");
    if (groupId) {
      const deleted = await sql`
        DELETE FROM finance_transactions
        WHERE user_email = ${userEmail}
          AND recurrence_group_id = ${groupId}
          AND tx_date >= ${txDate}
        RETURNING id
      `;
      return { deletedCount: deleted.length, deletedIds: deleted.map((r) => String(r.id)) };
    }
  }

  const rows = await sql`
    DELETE FROM finance_transactions
    WHERE id = ${id} AND user_email = ${userEmail}
    RETURNING id
  `;
  return { deletedCount: rows.length, deletedIds: rows.map((r) => String(r.id)) };
}

export async function setMonthlyBudget(userEmail: string, budgetCents: number): Promise<number> {
  await ensureFinanceTables();
  const sql = getSql();
  const clean = Math.max(0, Math.min(100_000_000_00, Math.round(budgetCents)));
  await sql`
    INSERT INTO finance_settings (user_email, monthly_budget_cents, updated_at)
    VALUES (${userEmail}, ${clean}, now())
    ON CONFLICT (user_email)
    DO UPDATE SET monthly_budget_cents = EXCLUDED.monthly_budget_cents, updated_at = now()
  `;
  return clean;
}
