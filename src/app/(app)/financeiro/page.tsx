import { auth } from "@/auth";
import FinanceBoard from "@/components/finance-board";
import { canOpenPage } from "@/lib/api-guard";
import { loadFinanceWindow } from "@/lib/finance";
import { currentMonthKey, type FinanceTransaction } from "@/lib/finance-model";
import { getUserTz } from "@/lib/user-tz";

export const metadata = { title: "Financeiro" };

export default async function FinanceiroPage() {
  if (!(await canOpenPage("/financeiro"))) return null;
  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase() ?? "";
  const tz = await getUserTz();
  const month = currentMonthKey(new Date(), tz);

  let transactions: FinanceTransaction[] = [];
  let budgetCents = 0;
  let error: string | null = null;

  if (email) {
    try {
      const data = await loadFinanceWindow(email, month);
      transactions = data.transactions;
      budgetCents = data.budgetCents;
    } catch (err) {
      error = err instanceof Error ? err.message : "Erro ao carregar dados financeiros";
    }
  }

  return (
    <FinanceBoard
      initialMonth={month}
      timeZone={tz}
      initialTransactions={transactions}
      initialBudgetCents={budgetCents}
      initialError={error}
    />
  );
}
