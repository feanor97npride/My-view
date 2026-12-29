// The assistant's read-only view of the Financeiro module.
import { listFinanceRange } from "./finance";
import { formatCurrencyBRL, queryTransactions, shiftMonthKey } from "./finance-model";

const LIMIT = 30;

export async function queryFinances(email: string, input: Record<string, unknown>, currentMonth: string): Promise<string> {
  const month = typeof input.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(input.month) ? input.month : currentMonth;
  const months = Math.min(24, Math.max(1, Math.round(Number(input.months) || 1)));
  const from = shiftMonthKey(month, 1 - months);
  const result = queryTransactions(await listFinanceRange(email, from, month), {
    type: input.type === "income" || input.type === "expense" ? input.type : undefined,
    text: typeof input.text === "string" ? input.text : undefined,
  });
  // Totals come ready: the model must not add them up itself.
  return JSON.stringify({
    period: { from, to: month },
    count: result.count,
    expenses: formatCurrencyBRL(result.expenseCents),
    stillToPay: formatCurrencyBRL(result.pendingExpenseCents),
    income: formatCurrencyBRL(result.incomeCents),
    expensesByCategory: result.byCategory.map((c) => ({ category: c.category, total: formatCurrencyBRL(c.cents) })),
    // The id is what update and delete take.
    entries: result.found.slice(0, LIMIT).map((t) => ({ id: t.id, date: t.date, title: t.title, value: formatCurrencyBRL(t.amountCents), type: t.type, status: t.status })),
    ...(result.count > LIMIT ? { note: `Só os ${LIMIT} lançamentos mais recentes estão listados; os totais contam todos.` } : {}),
  });
}
