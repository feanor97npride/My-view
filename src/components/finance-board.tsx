"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FinanceAnalytics from "@/components/finance-analytics";
import FinanceDeleteDialog from "@/components/finance-delete-dialog";
import FinanceHero from "@/components/finance-hero";
import FinanceIncomeSplit from "@/components/finance-income-split";
import FinanceKpiCards from "@/components/finance-kpi-cards";
import FinanceQuickEntry from "@/components/finance-quick-entry";
import { todayIsoInMonth, type ListFilter, type ScopeView } from "@/components/finance-shared";
import FinanceTransactionList from "@/components/finance-transaction-list";
import FinancePush from "@/components/finance-push";
import FinanceTransactionModal from "@/components/finance-transaction-modal";
import {
  buildCsvExport,
  formatCurrencyBRL,
  summarizeMonth,
  type FinanceScope,
  type FinanceStatus,
  type FinanceTransaction,
  type FinanceType,
} from "@/lib/finance-model";

type Props = {
  initialMonth: string;
  timeZone: string;
  initialTransactions: FinanceTransaction[];
  initialBudgetCents: number;
  initialError?: string | null;
};

export default function FinanceBoard({
  initialMonth,
  timeZone,
  initialTransactions,
  initialBudgetCents,
  initialError = null,
}: Props) {
  const [month, setMonth] = useState(initialMonth);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>(initialTransactions);
  const [budgetCents, setBudgetCents] = useState<number>(initialBudgetCents);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [toast, setToast] = useState<string | null>(null);

  // Scope view & list filters
  const [scopeView, setScopeView] = useState<ScopeView>("all");
  const [listFilter, setListFilter] = useState<ListFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  // Full modal (create or edit)
  const [modal, setModal] = useState<{
    tx: FinanceTransaction | null;
    defaults: { type: FinanceType; scope: FinanceScope; date: string };
  } | null>(null);

  const [deleting, setDeleting] = useState<FinanceTransaction | null>(null); // series entry waiting for a choice
  const [busyId, setBusyId] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  }

  // A refresh of the page (after the assistant adds something) brings new data: reload the month on screen.
  const serverData = useRef(initialTransactions);
  useEffect(() => {
    if (serverData.current === initialTransactions) return;
    serverData.current = initialTransactions;
    void fetch(`/api/finance/transactions?month=${encodeURIComponent(month)}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ transactions: FinanceTransaction[] }>) : null))
      .then((data) => data && setTransactions(data.transactions))
      .catch(() => {});
  }, [initialTransactions, month]);

  async function fetchMonth(targetMonth: string) {
    setLoadingMonth(true);
    setError(null);
    setCategoryFilter(null);
    try {
      const res = await fetch(`/api/finance/transactions?month=${encodeURIComponent(targetMonth)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        month?: string;
        budgetCents?: number;
        transactions?: FinanceTransaction[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Erro ao carregar mês");
      setMonth(data.month ?? targetMonth);
      setTransactions(data.transactions ?? []);
      if (typeof data.budgetCents === "number") setBudgetCents(data.budgetCents);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar lançamentos");
    } finally {
      setLoadingMonth(false);
    }
  }

  const scopedTransactions = useMemo(
    () => (scopeView === "all" ? transactions : transactions.filter((t) => t.scope === scopeView)),
    [transactions, scopeView],
  );

  const fullSummary = useMemo(() => summarizeMonth(transactions, month), [transactions, month]);
  const summary = useMemo(() => summarizeMonth(scopedTransactions, month), [scopedTransactions, month]);

  const monthTransactions = useMemo(
    () =>
      scopedTransactions
        .filter((t) => t.date.startsWith(`${month}-`))
        .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date))),
    [scopedTransactions, month],
  );

  function toggleListFilter(filter: ListFilter) {
    setListFilter((cur) => (cur === filter ? "all" : filter));
  }

  function openCreateModal(type: FinanceType = "expense", defaultScope?: FinanceScope) {
    const scope: FinanceScope = defaultScope ?? (scopeView === "all" ? "pf" : scopeView);
    setModal({ tx: null, defaults: { type, scope, date: todayIsoInMonth(month, timeZone) } });
  }

  function openEditModal(tx: FinanceTransaction) {
    setModal({ tx, defaults: tx });
  }

  async function toggleStatus(tx: FinanceTransaction) {
    const nextStatus: FinanceStatus = tx.status === "paid" ? "pending" : "paid";
    setBusyId(tx.id);
    try {
      const res = await fetch(`/api/finance/transactions/${encodeURIComponent(tx.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { transaction?: FinanceTransaction; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Erro ao atualizar status");
      if (data.transaction) {
        setTransactions((prev) => prev.map((t) => (t.id === tx.id ? data.transaction! : t)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao alterar status");
    } finally {
      setBusyId(null);
    }
  }

  function requestDelete(tx: FinanceTransaction) {
    if (tx.recurrenceGroupId) setDeleting(tx);
    else if (window.confirm(`Excluir "${tx.title}" (${formatCurrencyBRL(tx.amountCents)})?`)) void deleteTransaction(tx, false);
  }

  async function deleteTransaction(tx: FinanceTransaction, includeFuture: boolean) {
    setBusyId(tx.id);
    try {
      const qs = includeFuture ? "?series=future" : "";
      const res = await fetch(`/api/finance/transactions/${encodeURIComponent(tx.id)}${qs}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { deletedIds?: string[]; deletedCount?: number; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Erro ao excluir");
      }
      const removedSet = new Set(data.deletedIds ?? [tx.id]);
      setTransactions((prev) => prev.filter((t) => !removedSet.has(t.id)));
      notify(
        (data.deletedCount ?? 1) > 1
          ? `${data.deletedCount} lançamentos da série excluídos.`
          : "Lançamento excluído.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir lançamento");
    } finally {
      setBusyId(null);
    }
  }

  function handleExportCsv() {
    const csv = buildCsvExport(monthTransactions);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `financeiro-${month}${scopeView !== "all" ? `-${scopeView}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="page-enter mx-auto flex w-full max-w-[1440px] flex-col gap-5 p-4 md:px-8 md:py-7 xl:px-10">
      <FinanceHero
        month={month}
        timeZone={timeZone}
        summary={summary}
        scopeView={scopeView}
        loadingMonth={loadingMonth}
        canExport={monthTransactions.length > 0}
        onExport={handleExportCsv}
        onCreate={() => openCreateModal("expense")}
        onScopeChange={(scope) => {
          setScopeView(scope);
          setListFilter("all");
        }}
        onMonthChange={fetchMonth}
      />

      {/* Alerts / Toast */}
      {error && (
        <div className="toast-enter flex items-center justify-between gap-3 rounded-xl border border-[var(--red-fg)]/30 bg-[var(--red-bg)] px-4 py-3 text-sm text-[var(--red-fg)]">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer font-semibold hover:underline">
            Fechar
          </button>
        </div>
      )}
      {toast && (
        <div className="toast-enter rounded-xl border border-[var(--green-fg)]/30 bg-[var(--green-bg)] px-4 py-3 text-sm font-medium text-[var(--green-fg)]">
          ✓ {toast}
        </div>
      )}

      <FinanceKpiCards
        summary={summary}
        scopeView={scopeView}
        listFilter={listFilter}
        budgetCents={budgetCents}
        onToggleRecurring={() => toggleListFilter("recurring")}
        onBudgetSaved={(cents) => {
          setBudgetCents(cents);
          notify("Orçamento mensal atualizado!");
        }}
        onError={setError}
      />

      <FinanceIncomeSplit
        month={month}
        summary={fullSummary}
        listFilter={listFilter}
        onToggleFilter={(filter) => {
          setScopeView("all");
          toggleListFilter(filter);
        }}
        onCreate={(scope) => openCreateModal("income", scope)}
      />

      <FinanceQuickEntry
        month={month}
        timeZone={timeZone}
        onCreated={(created, message) => {
          setTransactions((prev) => [...created, ...prev]);
          notify(message);
        }}
        onError={setError}
      />

      <FinanceAnalytics
        month={month}
        summary={summary}
        transactions={scopedTransactions}
        categoryFilter={categoryFilter}
        onCategoryChange={setCategoryFilter}
        onOpenMonth={fetchMonth}
      />

      <FinancePush />

      <FinanceTransactionList
        month={month}
        transactions={monthTransactions}
        loading={loadingMonth}
        busyId={busyId}
        listFilter={listFilter}
        categoryFilter={categoryFilter}
        onFilterChange={setListFilter}
        onClearCategory={() => setCategoryFilter(null)}
        onToggleStatus={toggleStatus}
        onEdit={openEditModal}
        onDelete={requestDelete}
        onCreate={() => openCreateModal("expense")}
      />

      {deleting && (
        <FinanceDeleteDialog
          tx={deleting}
          onCancel={() => setDeleting(null)}
          onConfirm={(includeFuture) => {
            setDeleting(null);
            void deleteTransaction(deleting, includeFuture);
          }}
        />
      )}

      {modal && (
        <FinanceTransactionModal
          editingTx={modal.tx}
          defaults={modal.defaults}
          onClose={() => setModal(null)}
          onUpdated={(tx) => {
            setTransactions((prev) => prev.map((t) => (t.id === tx.id ? tx : t)));
            notify("Lançamento atualizado!");
          }}
          onCreated={async (createdList, date, message) => {
            const createdMonth = date.slice(0, 7);
            if (createdMonth !== month) await fetchMonth(createdMonth);
            else setTransactions((prev) => [...createdList, ...prev]);
            notify(message);
          }}
        />
      )}
    </main>
  );
}
