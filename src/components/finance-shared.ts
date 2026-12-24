// Types and helpers shared by the sections of the Financeiro page.
import type { FinanceScope } from "@/lib/finance-model";
import { dayKey } from "@/lib/task-dates";

export type ScopeView = "all" | FinanceScope;
export type ListFilter = "all" | "income_pj" | "income_pf" | "income" | "expense" | "recurring" | "pending";

export function todayIsoInMonth(monthKey: string, tz: string): string {
  const today = dayKey(new Date(), tz);
  return today.startsWith(`${monthKey}-`) ? today : `${monthKey}-01`;
}
