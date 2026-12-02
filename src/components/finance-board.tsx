"use client";

import { useMemo, useState } from "react";
import {
  buildCsvExport,
  buildMonthlyTrend,
  currentMonthKey,
  EXPENSE_CATEGORIES,
  formatCurrencyBRL,
  formatMonthLabel,
  getCategoryMeta,
  getPaymentMethodLabel,
  INCOME_CATEGORIES,
  parseCurrencyToCents,
  PAYMENT_METHODS,
  shiftMonthKey,
  summarizeMonth,
  type FinanceScope,
  type FinanceStatus,
  type FinanceTransaction,
  type FinanceType,
  type PaymentMethod,
} from "@/lib/finance-model";

type Props = {
  initialMonth: string;
  initialTransactions: FinanceTransaction[];
  initialBudgetCents: number;
  initialError?: string | null;
};

type ListFilter = "all" | "income_pj" | "income_pf" | "income" | "expense" | "pending";

function todayIsoInMonth(monthKey: string): string {
  const now = new Date();
  const curMonth = currentMonthKey(now);
  if (monthKey === curMonth) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return `${monthKey}-01`;
}

function formatDateBr(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${m[3]}/${m[2]}`;
}

export default function FinanceBoard({
  initialMonth,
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
  const [scopeView, setScopeView] = useState<"all" | FinanceScope>("all");
  const [listFilter, setListFilter] = useState<ListFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Quick inline input state
  const [qType, setQType] = useState<FinanceType>("expense");
  const [qScope, setQScope] = useState<FinanceScope>("pf");
  const [qTitle, setQTitle] = useState("");
  const [qAmount, setQAmount] = useState("");
  const [qCategory, setQCategory] = useState("alimentacao");
  const [qSaving, setQSaving] = useState(false);

  // Budget inline edit
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState("");
  const [savingBudget, setSavingBudget] = useState(false);

  // Full modal (create or edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null);
  const [mType, setMType] = useState<FinanceType>("expense");
  const [mScope, setMScope] = useState<FinanceScope>("pf");
  const [mTitle, setMTitle] = useState("");
  const [mAmount, setMAmount] = useState("");
  const [mCategory, setMCategory] = useState("alimentacao");
  const [mDate, setMDate] = useState(() => todayIsoInMonth(initialMonth));
  const [mStatus, setMStatus] = useState<FinanceStatus>("paid");
  const [mMethod, setMMethod] = useState<PaymentMethod>("pix");
  const [mNotes, setMNotes] = useState("");
  const [mRepeat, setMRepeat] = useState(1);
  const [mSaving, setMSaving] = useState(false);
  const [mError, setMError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  }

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

  // Full-month summary (for PJ vs PF comparison card) and scoped summary (for KPIs/charts)
  const fullSummary = useMemo(() => summarizeMonth(transactions, month), [transactions, month]);
  const summary = useMemo(() => summarizeMonth(scopedTransactions, month), [scopedTransactions, month]);
  const trend = useMemo(() => buildMonthlyTrend(scopedTransactions, month, 6), [scopedTransactions, month]);

  const monthTransactions = useMemo(
    () =>
      scopedTransactions
        .filter((t) => t.date.startsWith(`${month}-`))
        .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date))),
    [scopedTransactions, month],
  );

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthTransactions.filter((t) => {
      if (listFilter === "expense" && t.type !== "expense") return false;
      if (listFilter === "income" && t.type !== "income") return false;
      if (listFilter === "income_pj" && !(t.type === "income" && t.scope === "pj")) return false;
      if (listFilter === "income_pf" && !(t.type === "income" && t.scope === "pf")) return false;
      if (listFilter === "pending" && t.status !== "pending") return false;
      if (categoryFilter && t.category !== categoryFilter) return false;
      if (q) {
        const meta = getCategoryMeta(t.category, t.type);
        const hay = `${t.title} ${t.scope} ${meta.label} ${t.notes} ${getPaymentMethodLabel(t.paymentMethod)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [monthTransactions, listFilter, categoryFilter, search]);

  const budgetPercent = budgetCents > 0 ? Math.min(100, Math.round((summary.expenseCents / budgetCents) * 100)) : 0;
  const budgetOver = budgetCents > 0 && summary.expenseCents > budgetCents;

  const pjIncomePercent =
    fullSummary.incomeCents > 0 ? Math.round((fullSummary.incomePjCents / fullSummary.incomeCents) * 100) : 0;
  const pfIncomePercent =
    fullSummary.incomeCents > 0 ? Math.max(0, 100 - pjIncomePercent) : 0;

  function switchQuickType(next: FinanceType) {
    setQType(next);
    setQCategory(next === "income" ? (qScope === "pj" ? "freelance" : "salario") : "alimentacao");
  }

  async function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = qTitle.trim();
    const cents = parseCurrencyToCents(qAmount);
    if (!title) {
      setError("Informe uma descrição no lançamento rápido.");
      return;
    }
    if (!cents) {
      setError("Informe um valor válido (ex.: 45,90).");
      return;
    }
    setQSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: qType,
          scope: qScope,
          title,
          amountCents: cents,
          category: qCategory,
          date: todayIsoInMonth(month),
          status: "paid",
          paymentMethod: "pix",
        }),
      });
      const data = (await res.json()) as { created?: FinanceTransaction[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      if (data.created?.length) {
        setTransactions((prev) => [...data.created!, ...prev]);
      }
      setQTitle("");
      setQAmount("");
      notify(
        qType === "income"
          ? `Receita ${qScope.toUpperCase()} registrada!`
          : `Despesa ${qScope.toUpperCase()} registrada!`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar lançamento");
    } finally {
      setQSaving(false);
    }
  }

  function openCreateModal(defaultType: FinanceType = "expense", defaultScope?: FinanceScope) {
    const scope: FinanceScope = defaultScope ?? (scopeView === "all" ? "pf" : scopeView);
    setEditingTx(null);
    setMType(defaultType);
    setMScope(scope);
    setMTitle("");
    setMAmount("");
    setMCategory(defaultType === "income" ? (scope === "pj" ? "freelance" : "salario") : "alimentacao");
    setMDate(todayIsoInMonth(month));
    setMStatus("paid");
    setMMethod("pix");
    setMNotes("");
    setMRepeat(1);
    setMError(null);
    setModalOpen(true);
  }

  function openEditModal(tx: FinanceTransaction) {
    setEditingTx(tx);
    setMType(tx.type);
    setMScope(tx.scope);
    setMTitle(tx.title);
    setMAmount((tx.amountCents / 100).toFixed(2).replace(".", ","));
    setMCategory(tx.category);
    setMDate(tx.date);
    setMStatus(tx.status);
    setMMethod(tx.paymentMethod);
    setMNotes(tx.notes);
    setMRepeat(1);
    setMError(null);
    setModalOpen(true);
  }

  async function handleModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = mTitle.trim();
    const cents = parseCurrencyToCents(mAmount);
    if (!title) {
      setMError("Informe uma descrição.");
      return;
    }
    if (!cents) {
      setMError("Informe um valor válido maior que zero.");
      return;
    }
    setMSaving(true);
    setMError(null);

    try {
      if (editingTx) {
        const res = await fetch(`/api/finance/transactions/${encodeURIComponent(editingTx.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: mType,
            scope: mScope,
            title,
            amountCents: cents,
            category: mCategory,
            date: mDate,
            status: mStatus,
            paymentMethod: mMethod,
            notes: mNotes,
          }),
        });
        const data = (await res.json()) as { transaction?: FinanceTransaction; error?: string };
        if (!res.ok) throw new Error(data.error ?? "Erro ao atualizar");
        if (data.transaction) {
          setTransactions((prev) => prev.map((t) => (t.id === editingTx.id ? data.transaction! : t)));
        }
        setModalOpen(false);
        notify("Lançamento atualizado!");
      } else {
        const res = await fetch("/api/finance/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: mType,
            scope: mScope,
            title,
            amountCents: cents,
            category: mCategory,
            date: mDate,
            status: mStatus,
            paymentMethod: mMethod,
            notes: mNotes,
            repeatMonths: mRepeat,
          }),
        });
        const data = (await res.json()) as { created?: FinanceTransaction[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? "Erro ao criar lançamento");
        const createdList = data.created ?? [];
        const createdMonth = mDate.slice(0, 7);
        if (createdMonth !== month) {
          await fetchMonth(createdMonth);
        } else if (createdList.length) {
          setTransactions((prev) => [...createdList, ...prev]);
        }
        setModalOpen(false);
        notify(
          createdList.length > 1
            ? `${createdList.length} lançamentos criados com sucesso!`
            : "Lançamento salvo!",
        );
      }
    } catch (err) {
      setMError(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setMSaving(false);
    }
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

  async function handleDelete(tx: FinanceTransaction) {
    if (!window.confirm(`Excluir "${tx.title}" (${formatCurrencyBRL(tx.amountCents)})?`)) return;
    setBusyId(tx.id);
    try {
      const res = await fetch(`/api/finance/transactions/${encodeURIComponent(tx.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error ?? "Erro ao excluir");
      }
      setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
      notify("Lançamento excluído.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir lançamento");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    setSavingBudget(true);
    setError(null);
    try {
      const res = await fetch("/api/finance/budget", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ budget: budgetDraft }),
      });
      const data = (await res.json()) as { budgetCents?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Erro ao salvar orçamento");
      setBudgetCents(data.budgetCents ?? 0);
      setEditingBudget(false);
      notify("Orçamento mensal atualizado!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar orçamento");
    } finally {
      setSavingBudget(false);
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

  const maxTrendCents = useMemo(
    () => Math.max(100, ...trend.flatMap((p) => [p.incomeCents, p.expenseCents])),
    [trend],
  );

  const quickCategories = qType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const modalCategories = mType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 pb-6">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">
            Gestão Financeira
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Meu Financeiro</h1>
          <p className="text-sm text-mute">
            Controle simples de entradas PF/PJ, saídas e orçamento mensal com lançamento manual rápido.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Global PF/PJ Scope Switcher */}
          <div className="inline-flex items-center rounded-xl border border-line bg-card p-1 text-xs font-semibold shadow-xs">
            {(
              [
                ["all", "Tudo"],
                ["pf", "PF"],
                ["pj", "PJ"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setScopeView(key);
                  setListFilter("all");
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 transition-colors ${
                  scopeView === key ? "bg-primary text-on-primary" : "text-mute hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Month selector */}
          <div className="inline-flex items-center rounded-xl border border-line bg-card p-1 shadow-xs">
            <button
              type="button"
              onClick={() => fetchMonth(shiftMonthKey(month, -1))}
              disabled={loadingMonth}
              aria-label="Mês anterior"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-bg hover:text-ink disabled:opacity-40"
            >
              ←
            </button>
            <span className="min-w-[132px] px-2 text-center text-sm font-semibold text-ink">
              {formatMonthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => fetchMonth(shiftMonthKey(month, 1))}
              disabled={loadingMonth}
              aria-label="Próximo mês"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-bg hover:text-ink disabled:opacity-40"
            >
              →
            </button>
          </div>

          {month !== currentMonthKey() && (
            <button
              type="button"
              onClick={() => fetchMonth(currentMonthKey())}
              className="btn min-h-10 px-3 text-xs"
            >
              Mês atual
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={monthTransactions.length === 0}
            className="btn min-h-10 px-3 text-xs disabled:opacity-40"
            title="Baixar lançamentos do mês em CSV"
          >
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={() => openCreateModal("expense")}
            className="btn-primary spring-btn min-h-10 px-4 text-sm font-semibold"
          >
            + Novo lançamento
          </button>
        </div>
      </header>

      {/* Alerts / Toast */}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--red-fg)]/30 bg-[var(--red-bg)] px-4 py-2.5 text-sm text-[var(--red-fg)]">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="ml-3 font-semibold hover:underline">
            Fechar
          </button>
        </div>
      )}
      {toast && (
        <div className="rounded-xl border border-[var(--green-fg)]/30 bg-[var(--green-bg)] px-4 py-2.5 text-sm font-medium text-[var(--green-fg)]">
          ✓ {toast}
        </div>
      )}

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Balance */}
        <div className="rounded-2xl border border-line bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-mute">
              Saldo do mês {scopeView !== "all" ? `(${scopeView.toUpperCase()})` : ""}
            </span>
            {summary.savingsRate !== null && (
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  background: summary.balanceCents >= 0 ? "var(--green-bg)" : "var(--red-bg)",
                  color: summary.balanceCents >= 0 ? "var(--green-fg)" : "var(--red-fg)",
                }}
              >
                {summary.savingsRate >= 0 ? `+${summary.savingsRate}%` : `${summary.savingsRate}%`}
              </span>
            )}
          </div>
          <p
            className="mt-2 text-2xl font-bold tracking-tight"
            style={{
              color:
                summary.balanceCents > 0
                  ? "var(--green-fg)"
                  : summary.balanceCents < 0
                    ? "var(--red-fg)"
                    : "var(--ink)",
            }}
          >
            {formatCurrencyBRL(summary.balanceCents)}
          </p>
          <p className="mt-1 text-xs text-mute">
            {summary.transactionCount} {summary.transactionCount === 1 ? "lançamento" : "lançamentos"} em{" "}
            {formatMonthLabel(month)}
          </p>
        </div>

        {/* Income */}
        <div className="rounded-2xl border border-line bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-mute">
              Receitas {scopeView !== "all" ? `(${scopeView.toUpperCase()})` : ""}
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              style={{ background: "var(--green-bg)", color: "var(--green-fg)" }}
            >
              Entradas
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink">
            {formatCurrencyBRL(summary.incomeCents)}
          </p>
          <p className="mt-1 text-xs text-mute">
            Recebido: {formatCurrencyBRL(summary.paidIncomeCents)}
            {summary.pendingIncomeCents > 0 && ` · A receber: ${formatCurrencyBRL(summary.pendingIncomeCents)}`}
          </p>
        </div>

        {/* Expenses */}
        <div className="rounded-2xl border border-line bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-mute">
              Despesas {scopeView !== "all" ? `(${scopeView.toUpperCase()})` : ""}
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              style={{ background: "var(--red-bg)", color: "var(--red-fg)" }}
            >
              Saídas
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink">
            {formatCurrencyBRL(summary.expenseCents)}
          </p>
          <p className="mt-1 text-xs text-mute">
            Pago: {formatCurrencyBRL(summary.paidExpenseCents)}
            {summary.pendingExpenseCents > 0 && ` · Pendente: ${formatCurrencyBRL(summary.pendingExpenseCents)}`}
          </p>
        </div>

        {/* Monthly Budget */}
        <div className="rounded-2xl border border-line bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-mute">Teto de gastos</span>
            <button
              type="button"
              onClick={() => {
                setBudgetDraft(budgetCents > 0 ? (budgetCents / 100).toFixed(2).replace(".", ",") : "");
                setEditingBudget((v) => !v);
              }}
              className="cursor-pointer text-xs font-medium text-primary hover:underline"
            >
              {editingBudget ? "Cancelar" : budgetCents > 0 ? "Ajustar" : "Definir"}
            </button>
          </div>

          {editingBudget ? (
            <form onSubmit={handleSaveBudget} className="mt-2 flex items-center gap-1.5">
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex.: 4000,00"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-sm text-ink outline-none focus:border-primary"
                autoFocus
              />
              <button
                type="submit"
                disabled={savingBudget}
                className="btn-primary shrink-0 px-3 py-1.5 text-xs font-semibold"
              >
                {savingBudget ? "..." : "OK"}
              </button>
            </form>
          ) : budgetCents > 0 ? (
            <>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-xl font-bold tracking-tight text-ink">{formatCurrencyBRL(budgetCents)}</p>
                <span
                  className="text-xs font-semibold"
                  style={{
                    color: budgetOver
                      ? "var(--red-fg)"
                      : budgetPercent >= 80
                        ? "var(--amber-fg)"
                        : "var(--green-fg)",
                  }}
                >
                  {Math.round((summary.expenseCents / budgetCents) * 100)}% usado
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-bg">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${budgetPercent}%`,
                    background: budgetOver
                      ? "var(--red-fg)"
                      : budgetPercent >= 80
                        ? "var(--amber-fg)"
                        : "var(--primary)",
                  }}
                />
              </div>
              <p className="mt-1.5 text-xs text-mute">
                {budgetOver
                  ? `Excedido em ${formatCurrencyBRL(summary.expenseCents - budgetCents)}`
                  : `Restam ${formatCurrencyBRL(budgetCents - summary.expenseCents)}`}
              </p>
            </>
          ) : (
            <div className="mt-2">
              <p className="text-sm font-medium text-ink">Sem limite definido</p>
              <p className="mt-1 text-xs text-mute">
                Defina um teto mensal para acompanhar seu ritmo de gastos.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Dedicated PJ vs PF Received Breakdown */}
      <section className="rounded-2xl border border-line bg-card p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Recebidos PJ × Recebidos PF</h2>
            <p className="text-xs text-mute">
              Separação das entradas de {formatMonthLabel(month)} entre Pessoa Jurídica e Pessoa Física
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateModal("income", "pj")}
              className="cursor-pointer rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-primary/50 hover:text-primary"
            >
              + Recebido PJ
            </button>
            <button
              type="button"
              onClick={() => openCreateModal("income", "pf")}
              className="cursor-pointer rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-[var(--teal-fg)]/50 hover:text-[var(--teal-fg)]"
            >
              + Recebido PF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* PJ Card */}
          <button
            type="button"
            onClick={() => {
              setScopeView("all");
              setListFilter((cur) => (cur === "income_pj" ? "all" : "income_pj"));
            }}
            className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
              listFilter === "income_pj"
                ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
                : "border-line bg-bg/60 hover:border-primary/40"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                <span
                  className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                  style={{ background: "var(--blue-bg)", color: "var(--blue-fg)" }}
                >
                  PJ
                </span>
                Recebidos Pessoa Jurídica
              </span>
              <span className="text-xs font-semibold text-mute">{pjIncomePercent}%</span>
            </div>
            <p className="mt-2 text-xl font-bold tracking-tight text-ink">
              {formatCurrencyBRL(fullSummary.incomePjCents)}
            </p>
            <p className="mt-1 text-xs text-mute">
              Recebido: <strong className="text-ink">{formatCurrencyBRL(fullSummary.paidIncomePjCents)}</strong>
              {fullSummary.pendingIncomePjCents > 0 && (
                <> · A receber: {formatCurrencyBRL(fullSummary.pendingIncomePjCents)}</>
              )}
            </p>
          </button>

          {/* PF Card */}
          <button
            type="button"
            onClick={() => {
              setScopeView("all");
              setListFilter((cur) => (cur === "income_pf" ? "all" : "income_pf"));
            }}
            className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
              listFilter === "income_pf"
                ? "border-[var(--teal-fg)] bg-[var(--teal-bg)]/40 ring-1 ring-[var(--teal-fg)]/30"
                : "border-line bg-bg/60 hover:border-[var(--teal-fg)]/40"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                <span
                  className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                  style={{ background: "var(--teal-bg)", color: "var(--teal-fg)" }}
                >
                  PF
                </span>
                Recebidos Pessoa Física
              </span>
              <span className="text-xs font-semibold text-mute">{pfIncomePercent}%</span>
            </div>
            <p className="mt-2 text-xl font-bold tracking-tight text-ink">
              {formatCurrencyBRL(fullSummary.incomePfCents)}
            </p>
            <p className="mt-1 text-xs text-mute">
              Recebido: <strong className="text-ink">{formatCurrencyBRL(fullSummary.paidIncomePfCents)}</strong>
              {fullSummary.pendingIncomePfCents > 0 && (
                <> · A receber: {formatCurrencyBRL(fullSummary.pendingIncomePfCents)}</>
              )}
            </p>
          </button>
        </div>

        {/* Proportional PJ vs PF Bar */}
        {fullSummary.incomeCents > 0 && (
          <div className="mt-3">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-bg">
              {pjIncomePercent > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${pjIncomePercent}%`, background: "var(--primary)" }}
                  title={`PJ: ${pjIncomePercent}%`}
                />
              )}
              {pfIncomePercent > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${pfIncomePercent}%`, background: "var(--teal-fg)" }}
                  title={`PF: ${pfIncomePercent}%`}
                />
              )}
            </div>
          </div>
        )}
      </section>

      {/* Quick Manual Entry Bar */}
      <section className="rounded-2xl border border-line bg-card p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-ink">Lançamento rápido</span>
            <span className="text-xs text-mute">Adicione uma movimentação manual em segundos</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* PF / PJ toggle */}
            <div className="inline-flex rounded-xl border border-line bg-bg p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setQScope("pf")}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 transition-colors ${
                  qScope === "pf"
                    ? "bg-[var(--teal-bg)] text-[var(--teal-fg)]"
                    : "text-mute hover:text-ink"
                }`}
              >
                PF
              </button>
              <button
                type="button"
                onClick={() => setQScope("pj")}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 transition-colors ${
                  qScope === "pj"
                    ? "bg-[var(--blue-bg)] text-[var(--blue-fg)]"
                    : "text-mute hover:text-ink"
                }`}
              >
                PJ
              </button>
            </div>

            {/* Expense / Income toggle */}
            <div className="inline-flex rounded-xl border border-line bg-bg p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchQuickType("expense")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition-colors ${
                  qType === "expense"
                    ? "bg-[var(--red-bg)] text-[var(--red-fg)]"
                    : "text-mute hover:text-ink"
                }`}
              >
                − Despesa
              </button>
              <button
                type="button"
                onClick={() => switchQuickType("income")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition-colors ${
                  qType === "income"
                    ? "bg-[var(--green-bg)] text-[var(--green-fg)]"
                    : "text-mute hover:text-ink"
                }`}
              >
                + Receita
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleQuickSubmit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <input
            type="text"
            placeholder={
              qType === "expense"
                ? "Ex.: Mercado, Terapia, Uber..."
                : qScope === "pj"
                  ? "Ex.: Nota fiscal cliente, Projeto MVA..."
                  : "Ex.: Salário, Reembolso, Dividendos..."
            }
            value={qTitle}
            onChange={(e) => setQTitle(e.target.value)}
            className="rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink outline-none transition-colors focus:border-primary sm:col-span-5"
          />
          <div className="relative sm:col-span-2">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-mute">
              R$
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={qAmount}
              onChange={(e) => setQAmount(e.target.value)}
              className="w-full rounded-xl border border-line bg-bg py-2.5 pr-3 pl-9 text-sm text-ink outline-none transition-colors focus:border-primary"
            />
          </div>
          <select
            value={qCategory}
            onChange={(e) => setQCategory(e.target.value)}
            aria-label="Categoria"
            className="rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-primary sm:col-span-3"
          >
            {quickCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={qSaving}
            className="btn-primary spring-btn min-h-11 px-4 text-sm font-semibold sm:col-span-2"
          >
            {qSaving ? "Salvando..." : "Adicionar"}
          </button>
        </form>
      </section>

      {/* Analytics Row: Category Breakdown + 6-Month Trend */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Expenses by Category */}
        <div className="rounded-2xl border border-line bg-card p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">Despesas por categoria</h2>
              <p className="text-xs text-mute">Clique em uma categoria para filtrar o extrato</p>
            </div>
            {categoryFilter && (
              <button
                type="button"
                onClick={() => setCategoryFilter(null)}
                className="cursor-pointer text-xs font-medium text-primary hover:underline"
              >
                Limpar filtro
              </button>
            )}
          </div>

          {summary.expenseByCategory.length === 0 ? (
            <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-line text-center text-xs text-mute">
              Nenhuma despesa lançada em {formatMonthLabel(month)}.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {summary.expenseByCategory.slice(0, 7).map((cat) => {
                const active = categoryFilter === cat.category;
                return (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => setCategoryFilter(active ? null : cat.category)}
                    className={`w-full cursor-pointer rounded-xl p-2 text-left transition-colors ${
                      active ? "bg-primary-soft ring-1 ring-primary/40" : "hover:bg-bg"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 font-medium text-ink">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: cat.color }}
                        />
                        {cat.label}
                        <span className="text-[11px] text-mute">({cat.count})</span>
                      </span>
                      <span className="font-semibold text-ink">
                        {formatCurrencyBRL(cat.totalCents)}{" "}
                        <span className="font-normal text-mute">({cat.percent}%)</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-bg">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(3, cat.percent)}%`, background: cat.color }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 6-Month Cashflow Chart */}
        <div className="rounded-2xl border border-line bg-card p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Fluxo dos últimos 6 meses</h2>
              <p className="text-xs text-mute">Clique em um mês para abrir seus lançamentos</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-mute">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--green-fg)" }} />
                Receitas
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--red-fg)" }} />
                Despesas
              </span>
            </div>
          </div>

          <div className="grid h-44 grid-cols-6 items-end gap-2 pt-3">
            {trend.map((pt) => {
              const incH = Math.round((pt.incomeCents / maxTrendCents) * 100);
              const expH = Math.round((pt.expenseCents / maxTrendCents) * 100);
              const isCurrent = pt.monthKey === month;
              return (
                <button
                  key={pt.monthKey}
                  type="button"
                  onClick={() => {
                    if (pt.monthKey !== month) fetchMonth(pt.monthKey);
                  }}
                  title={`${formatMonthLabel(pt.monthKey)}\nReceitas: ${formatCurrencyBRL(pt.incomeCents)}\nDespesas: ${formatCurrencyBRL(pt.expenseCents)}\nSaldo: ${formatCurrencyBRL(pt.balanceCents)}`}
                  className={`group flex h-full cursor-pointer flex-col items-center justify-end gap-1.5 rounded-xl p-1.5 transition-colors ${
                    isCurrent ? "bg-primary-soft/70 ring-1 ring-primary/30" : "hover:bg-bg"
                  }`}
                >
                  <div className="flex h-28 w-full items-end justify-center gap-1">
                    <div
                      className="w-3 rounded-t-md transition-all duration-300 sm:w-4"
                      style={{
                        height: `${pt.incomeCents > 0 ? Math.max(6, incH) : 2}%`,
                        background: pt.incomeCents > 0 ? "var(--green-fg)" : "var(--line)",
                        opacity: pt.incomeCents > 0 ? 0.9 : 0.45,
                      }}
                    />
                    <div
                      className="w-3 rounded-t-md transition-all duration-300 sm:w-4"
                      style={{
                        height: `${pt.expenseCents > 0 ? Math.max(6, expH) : 2}%`,
                        background: pt.expenseCents > 0 ? "var(--red-fg)" : "var(--line)",
                        opacity: pt.expenseCents > 0 ? 0.85 : 0.45,
                      }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      isCurrent ? "font-bold text-primary" : "text-mute group-hover:text-ink"
                    }`}
                  >
                    {pt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Transactions List */}
      <section className="rounded-2xl border border-line bg-card p-4 shadow-xs">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", `Todos (${monthTransactions.length})`],
                ["income_pj", "Recebidos PJ"],
                ["income_pf", "Recebidos PF"],
                ["expense", "Despesas"],
                ["pending", "Pendentes"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setListFilter(key)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  listFilter === key
                    ? "bg-primary text-on-primary"
                    : "border border-line bg-bg text-mute hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
            {categoryFilter && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                {getCategoryMeta(categoryFilter).label}
                <button
                  type="button"
                  onClick={() => setCategoryFilter(null)}
                  className="ml-0.5 cursor-pointer hover:opacity-70"
                  aria-label="Remover filtro de categoria"
                >
                  ×
                </button>
              </span>
            )}
          </div>

          <input
            type="search"
            placeholder="Buscar descrição, PJ/PF, categoria..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-line bg-bg px-3.5 py-2 text-sm text-ink outline-none focus:border-primary sm:w-64"
          />
        </div>

        {loadingMonth ? (
          <div className="py-12 text-center text-sm text-mute">Carregando lançamentos...</div>
        ) : filteredTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line py-12 text-center">
            <p className="text-sm font-semibold text-ink">Nenhum lançamento encontrado</p>
            <p className="mt-1 max-w-sm text-xs text-mute">
              Use a barra de lançamento rápido acima ou clique em &ldquo;+ Novo lançamento&rdquo; para começar a
              registrar suas movimentações de {formatMonthLabel(month)}.
            </p>
            <button
              type="button"
              onClick={() => openCreateModal("expense")}
              className="btn-primary mt-4 px-4 py-2 text-xs font-semibold"
            >
              + Registrar primeiro lançamento
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {filteredTransactions.map((tx) => {
              const meta = getCategoryMeta(tx.category, tx.type);
              const isBusy = busyId === tx.id;
              return (
                <li
                  key={tx.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className="mt-1 h-3 w-3 shrink-0 rounded-full"
                      style={{ background: meta.color }}
                      title={meta.label}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-ink">{tx.title}</span>
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase"
                          style={
                            tx.scope === "pj"
                              ? { background: "var(--blue-bg)", color: "var(--blue-fg)" }
                              : { background: "var(--teal-bg)", color: "var(--teal-fg)" }
                          }
                        >
                          {tx.scope === "pj" ? "PJ" : "PF"}
                        </span>
                        <span className="rounded-md bg-bg px-2 py-0.5 text-[11px] font-medium text-mute">
                          {meta.label}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-mute">
                        <span>{formatDateBr(tx.date)}</span>
                        <span>·</span>
                        <span>{getPaymentMethodLabel(tx.paymentMethod)}</span>
                        {tx.notes && (
                          <>
                            <span>·</span>
                            <span className="max-w-[260px] truncate">{tx.notes}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2.5 pl-6 sm:justify-end sm:pl-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => toggleStatus(tx)}
                      title="Clique para alternar entre Pago e Pendente"
                      className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-opacity hover:opacity-80 disabled:opacity-40"
                      style={
                        tx.status === "paid"
                          ? { background: "var(--green-bg)", color: "var(--green-fg)" }
                          : { background: "var(--amber-bg)", color: "var(--amber-fg)" }
                      }
                    >
                      {tx.status === "paid" ? (tx.type === "income" ? "Recebido" : "Pago") : "Pendente"}
                    </button>

                    <span
                      className="min-w-[104px] text-right text-sm font-bold tabular-nums"
                      style={{ color: tx.type === "income" ? "var(--green-fg)" : "var(--ink)" }}
                    >
                      {tx.type === "income" ? "+" : "−"} {formatCurrencyBRL(tx.amountCents)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditModal(tx)}
                        aria-label="Editar lançamento"
                        className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-mute transition-colors hover:bg-bg hover:text-ink"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(tx)}
                        aria-label="Excluir lançamento"
                        className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-mute transition-colors hover:bg-[var(--red-bg)] hover:text-[var(--red-fg)]"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-card p-5 shadow-xl sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">
                {editingTx ? "Editar lançamento" : "Novo lançamento"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-mute hover:bg-bg hover:text-ink"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="flex flex-col gap-3.5">
              {/* Type toggle */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-bg p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMType("expense");
                    if (!EXPENSE_CATEGORIES.some((c) => c.id === mCategory)) setMCategory("alimentacao");
                  }}
                  className={`cursor-pointer rounded-lg py-2 text-sm font-semibold transition-colors ${
                    mType === "expense"
                      ? "bg-[var(--red-bg)] text-[var(--red-fg)]"
                      : "text-mute hover:text-ink"
                  }`}
                >
                  − Despesa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMType("income");
                    if (!INCOME_CATEGORIES.some((c) => c.id === mCategory)) {
                      setMCategory(mScope === "pj" ? "freelance" : "salario");
                    }
                  }}
                  className={`cursor-pointer rounded-lg py-2 text-sm font-semibold transition-colors ${
                    mType === "income"
                      ? "bg-[var(--green-bg)] text-[var(--green-fg)]"
                      : "text-mute hover:text-ink"
                  }`}
                >
                  + Receita
                </button>
              </div>

              {/* Scope PF / PJ toggle */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-mute">Perfil (PF / PJ)</label>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-bg p-1">
                  <button
                    type="button"
                    onClick={() => setMScope("pf")}
                    className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors ${
                      mScope === "pf"
                        ? "bg-[var(--teal-bg)] text-[var(--teal-fg)]"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    PF · Pessoa Física
                  </button>
                  <button
                    type="button"
                    onClick={() => setMScope("pj")}
                    className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors ${
                      mScope === "pj"
                        ? "bg-[var(--blue-bg)] text-[var(--blue-fg)]"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    PJ · Pessoa Jurídica
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-mute">Descrição</label>
                <input
                  type="text"
                  required
                  placeholder={
                    mType === "expense"
                      ? "Ex.: Aluguel, Supermercado, Terapia"
                      : mScope === "pj"
                        ? "Ex.: Nota fiscal cliente, Consultoria MVA"
                        : "Ex.: Salário, Reembolso, Rendimentos"
                  }
                  value={mTitle}
                  onChange={(e) => setMTitle(e.target.value)}
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mute">Valor (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="0,00"
                    value={mAmount}
                    onChange={(e) => setMAmount(e.target.value)}
                    className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mute">Data</label>
                  <input
                    type="date"
                    required
                    value={mDate}
                    onChange={(e) => setMDate(e.target.value)}
                    className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mute">Categoria</label>
                  <select
                    value={mCategory}
                    onChange={(e) => setMCategory(e.target.value)}
                    className="w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-ink outline-none focus:border-primary"
                  >
                    {modalCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mute">Forma de pagamento</label>
                  <select
                    value={mMethod}
                    onChange={(e) => setMMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-ink outline-none focus:border-primary"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mute">Status</label>
                  <select
                    value={mStatus}
                    onChange={(e) => setMStatus(e.target.value as FinanceStatus)}
                    className="w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-ink outline-none focus:border-primary"
                  >
                    <option value="paid">{mType === "income" ? "Recebido" : "Pago"}</option>
                    <option value="pending">Pendente</option>
                  </select>
                </div>

                {!editingTx && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-mute">
                      Repetir / Parcelar (meses)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={mRepeat}
                      onChange={(e) => setMRepeat(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
                      className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
                    />
                  </div>
                )}
              </div>

              {!editingTx && mRepeat > 1 && (
                <p className="rounded-xl bg-primary-soft px-3 py-2 text-xs text-primary">
                  Serão criados {mRepeat} lançamentos mensais (ex.: &ldquo;{mTitle.trim() || "Lançamento"} (1/
                  {mRepeat})&rdquo; até ({mRepeat}/{mRepeat})). Os meses futuros entram como Pendente.
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-mute">Observações (opcional)</label>
                <textarea
                  rows={2}
                  placeholder="Detalhes extras, NF, cliente, número da parcela..."
                  value={mNotes}
                  onChange={(e) => setMNotes(e.target.value)}
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2 text-sm text-ink outline-none focus:border-primary"
                />
              </div>

              {mError && (
                <p className="rounded-xl bg-[var(--red-bg)] px-3 py-2 text-xs font-medium text-[var(--red-fg)]">
                  {mError}
                </p>
              )}

              <div className="mt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn min-h-10 px-4 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={mSaving}
                  className="btn-primary spring-btn min-h-10 px-5 text-sm font-semibold"
                >
                  {mSaving ? "Salvando..." : editingTx ? "Salvar alterações" : "Salvar lançamento"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
