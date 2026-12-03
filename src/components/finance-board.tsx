"use client";

import { useMemo, useState } from "react";
import { AnimatedCurrency, CategoryDonut, CategoryIcon } from "@/components/finance-visuals";
import { SpotlightCard } from "@/components/mva-motion";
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

type ListFilter = "all" | "income_pj" | "income_pf" | "income" | "expense" | "recurring" | "pending";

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
  const [hoveredTrendMonth, setHoveredTrendMonth] = useState<string | null>(null);

  // Quick inline input state
  const [qType, setQType] = useState<FinanceType>("expense");
  const [qScope, setQScope] = useState<FinanceScope>("pf");
  const [qRecurring, setQRecurring] = useState(false);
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
  const [mRecurring, setMRecurring] = useState(false);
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
      if (listFilter === "recurring" && !t.isRecurring) return false;
      if (listFilter === "pending" && t.status !== "pending") return false;
      if (categoryFilter && t.category !== categoryFilter) return false;
      if (q) {
        const meta = getCategoryMeta(t.category, t.type);
        const hay = `${t.title} ${t.scope} ${t.isRecurring ? "recorrente fixa" : ""} ${meta.label} ${t.notes} ${getPaymentMethodLabel(t.paymentMethod)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [monthTransactions, listFilter, categoryFilter, search]);

  const budgetPercent = budgetCents > 0 ? Math.min(100, Math.round((summary.expenseCents / budgetCents) * 100)) : 0;
  const budgetOver = budgetCents > 0 && summary.expenseCents > budgetCents;

  const pjIncomePercent =
    fullSummary.incomeCents > 0 ? Math.round((fullSummary.incomePjCents / fullSummary.incomeCents) * 100) : 0;
  const pfIncomePercent = fullSummary.incomeCents > 0 ? Math.max(0, 100 - pjIncomePercent) : 0;

  const recurringShare =
    summary.expenseCents > 0 ? Math.round((summary.recurringExpenseCents / summary.expenseCents) * 100) : 0;
  const incomePaidShare =
    summary.incomeCents > 0 ? Math.round((summary.paidIncomeCents / summary.incomeCents) * 100) : 0;
  const expensePaidShare =
    summary.expenseCents > 0 ? Math.round((summary.paidExpenseCents / summary.expenseCents) * 100) : 0;

  // Health ring metric: positive savings rate (0-100%) or neutral when empty
  const healthPct =
    summary.incomeCents > 0
      ? Math.max(0, Math.min(100, summary.savingsRate ?? 0))
      : summary.expenseCents > 0
        ? 0
        : 100;
  const healthRingColor =
    summary.incomeCents === 0 && summary.expenseCents === 0
      ? "var(--primary)"
      : summary.balanceCents < 0
        ? "var(--red-fg)"
        : healthPct >= 25
          ? "var(--green-fg)"
          : "var(--amber-fg)";
  const healthHeadline =
    summary.transactionCount === 0
      ? "Pronto para registrar o mês"
      : summary.balanceCents > 0
        ? summary.savingsRate !== null
          ? `Fluxo positivo · ${summary.savingsRate}% economizado`
          : "Saldo positivo no mês"
        : summary.balanceCents < 0
          ? "Atenção · Saídas acima das entradas"
          : "Entradas e saídas empatadas";

  const activeTrendPoint = useMemo(() => {
    const target = hoveredTrendMonth ?? month;
    return trend.find((p) => p.monthKey === target) ?? trend[trend.length - 1] ?? null;
  }, [trend, hoveredTrendMonth, month]);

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
          isRecurring: qRecurring,
          repeatMonths: qRecurring ? 12 : 1,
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
      setQRecurring(false);
      notify(
        qRecurring
          ? `${qType === "income" ? "Receita" : "Despesa"} recorrente criada para os próximos 12 meses!`
          : qType === "income"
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
    setMRecurring(false);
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
    setMRecurring(tx.isRecurring);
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
            isRecurring: mRecurring,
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
            isRecurring: mRecurring,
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
          mRecurring && createdList.length > 1
            ? `Recorrência mensal criada (${createdList.length} meses)!`
            : createdList.length > 1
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
    let deleteFuture = false;
    if (tx.recurrenceGroupId) {
      const confirmed = window.confirm(
        `Excluir "${tx.title}" (${formatCurrencyBRL(tx.amountCents)})?\n\nClique em OK para excluir este lançamento.`,
      );
      if (!confirmed) return;
      deleteFuture = window.confirm(
        "Este lançamento faz parte de uma série recorrente.\n\nDeseja excluir também os meses futuros desta série?\n(OK = este e futuros · Cancelar = apenas este mês)",
      );
    } else {
      if (!window.confirm(`Excluir "${tx.title}" (${formatCurrencyBRL(tx.amountCents)})?`)) return;
    }

    setBusyId(tx.id);
    try {
      const qs = deleteFuture ? "?series=future" : "";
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
  const hasTrendData = useMemo(
    () => trend.some((p) => p.incomeCents > 0 || p.expenseCents > 0),
    [trend],
  );

  const quickCategories = qType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const modalCategories = mType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (healthPct / 100) * ringCircumference;

  return (
    <main className="page-enter mx-auto flex w-full max-w-[1440px] flex-col gap-5 p-4 md:px-8 md:py-7 xl:px-10">
      {/* MVA Visual Hero Banner */}
      <SpotlightCard className="dot-grid relative overflow-hidden rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--primary) 0%, transparent 70%)" }}
        />

        <div className="relative flex flex-col gap-5">
          {/* Top row: Kicker + Title + Primary Actions */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="kicker">Gestão Financeira</span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg/90 px-2.5 py-0.5 text-[11px] font-medium text-mute">
                  <span className="live-dot" />
                  {healthHeadline}
                </span>
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Meu Financeiro
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={monthTransactions.length === 0}
                className="btn spring-btn text-xs sm:text-sm disabled:cursor-not-allowed disabled:opacity-45"
                title="Baixar lançamentos do mês em CSV"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Exportar CSV
              </button>

              <button
                type="button"
                onClick={() => openCreateModal("expense")}
                className="btn btn-primary spring-btn flex-1 text-xs sm:flex-none sm:text-sm"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Novo lançamento
              </button>
            </div>
          </div>

          {/* Center row: Big animated balance + Health Gauge */}
          <div className="flex flex-col gap-4 rounded-2xl border border-line/80 bg-bg/65 p-4 backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mute">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="5" width="20" height="14" rx="2" />
                    <path d="M16 12h.01" />
                    <path d="M2 10h20" />
                  </svg>
                </span>
                Saldo {scopeView !== "all" ? `(${scopeView.toUpperCase()})` : "Consolidado"} · {formatMonthLabel(month)}
              </p>
              <p
                className="mt-2 font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl"
                style={{
                  color:
                    summary.balanceCents > 0
                      ? "var(--green-fg)"
                      : summary.balanceCents < 0
                        ? "var(--red-fg)"
                        : "var(--ink)",
                }}
              >
                <AnimatedCurrency cents={summary.balanceCents} />
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: "var(--green-fg)" }} />
                  Entradas: <strong className="font-semibold text-ink tabular-nums">{formatCurrencyBRL(summary.incomeCents)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: "var(--red-fg)" }} />
                  Saídas: <strong className="font-semibold text-ink tabular-nums">{formatCurrencyBRL(summary.expenseCents)}</strong>
                </span>
                <span>
                  {summary.transactionCount} {summary.transactionCount === 1 ? "lançamento" : "lançamentos"}
                </span>
              </div>
            </div>

            {/* Animated Savings / Health Ring */}
            <div className="flex items-center gap-3.5 self-start sm:self-center">
              <div className="relative flex h-[104px] w-[104px] shrink-0 items-center justify-center">
                <svg width="104" height="104" viewBox="0 0 104 104" className="-rotate-90" aria-hidden="true">
                  <circle cx="52" cy="52" r={ringRadius} fill="none" stroke="var(--line)" strokeWidth="9" />
                  <circle
                    cx="52"
                    cy="52"
                    r={ringRadius}
                    fill="none"
                    stroke={healthRingColor}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display text-lg font-bold text-ink tabular-nums">
                    {summary.incomeCents > 0 ? `${summary.savingsRate ?? 0}%` : "—"}
                  </span>
                  <span className="text-[10px] font-medium text-mute">economia</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom row: Scope Switcher + Month Selector */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Filtrar perfil financeiro"
              className="grid grid-cols-3 rounded-xl border border-line bg-bg p-1 text-xs font-semibold sm:inline-flex"
            >
              {(
                [
                  ["all", "Visão Geral"],
                  ["pf", "Somente PF"],
                  ["pj", "Somente PJ"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={scopeView === key}
                  onClick={() => {
                    setScopeView(key);
                    setListFilter("all");
                  }}
                  className={`spring-btn cursor-pointer rounded-lg px-3 py-1.5 transition-colors ${
                    scopeView === key
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-mute hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              {month !== currentMonthKey() && (
                <button
                  type="button"
                  onClick={() => fetchMonth(currentMonthKey())}
                  className="btn spring-btn py-1.5 text-xs"
                >
                  Mês atual
                </button>
              )}
              <div className="inline-flex flex-1 items-center justify-between rounded-xl border border-line bg-bg p-1 sm:flex-none">
                <button
                  type="button"
                  onClick={() => fetchMonth(shiftMonthKey(month, -1))}
                  disabled={loadingMonth}
                  aria-label="Mês anterior"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-card hover:text-ink disabled:opacity-40"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
                <span className="inline-flex min-w-[146px] items-center justify-center gap-1.5 px-2 text-center text-sm font-semibold text-ink">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  {formatMonthLabel(month)}
                </span>
                <button
                  type="button"
                  onClick={() => fetchMonth(shiftMonthKey(month, 1))}
                  disabled={loadingMonth}
                  aria-label="Próximo mês"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-card hover:text-ink disabled:opacity-40"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </SpotlightCard>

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

      {/* 4 Animated KPI Cards with Icon Capsules */}
      <section aria-label="Indicadores financeiros" className="spring-card spring-d1 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Receitas */}
        <SpotlightCard className="card bento-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ background: "var(--green-bg)", color: "var(--green-fg)" }}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="7" y1="17" x2="17" y2="7" />
                <polyline points="7 7 17 7 17 17" />
              </svg>
            </span>
            <span className="chip chip-green">Entradas</span>
          </div>
          <div className="mt-3">
            <p className="text-xs font-medium text-mute">
              Receitas {scopeView !== "all" ? `(${scopeView.toUpperCase()})` : "do mês"}
            </p>
            <p className="mt-1 font-display text-2xl font-bold tracking-tight text-ink tabular-nums">
              <AnimatedCurrency cents={summary.incomeCents} />
            </p>
          </div>
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${incomePaidShare}%`, background: "var(--green-fg)" }}
              />
            </div>
            <p className="mt-1.5 text-xs text-mute">
              Recebido: <strong className="font-semibold text-ink">{formatCurrencyBRL(summary.paidIncomeCents)}</strong>
              {summary.pendingIncomeCents > 0 && ` · A receber: ${formatCurrencyBRL(summary.pendingIncomeCents)}`}
            </p>
          </div>
        </SpotlightCard>

        {/* Despesas */}
        <SpotlightCard className="card bento-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ background: "var(--red-bg)", color: "var(--red-fg)" }}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="7" y1="7" x2="17" y2="17" />
                <polyline points="17 7 17 17 7 17" />
              </svg>
            </span>
            <span className="chip chip-red">Saídas</span>
          </div>
          <div className="mt-3">
            <p className="text-xs font-medium text-mute">
              Despesas {scopeView !== "all" ? `(${scopeView.toUpperCase()})` : "do mês"}
            </p>
            <p className="mt-1 font-display text-2xl font-bold tracking-tight text-ink tabular-nums">
              <AnimatedCurrency cents={summary.expenseCents} />
            </p>
          </div>
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${expensePaidShare}%`, background: "var(--red-fg)" }}
              />
            </div>
            <p className="mt-1.5 text-xs text-mute">
              Pago: <strong className="font-semibold text-ink">{formatCurrencyBRL(summary.paidExpenseCents)}</strong>
              {summary.pendingExpenseCents > 0 && ` · Pendente: ${formatCurrencyBRL(summary.pendingExpenseCents)}`}
            </p>
          </div>
        </SpotlightCard>

        {/* Despesas Fixas / Recorrentes */}
        <SpotlightCard className="card bento-card flex flex-col justify-between">
          <button
            type="button"
            onClick={() => setListFilter((cur) => (cur === "recurring" ? "all" : "recurring"))}
            className="flex h-full w-full cursor-pointer flex-col justify-between text-left"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ background: "var(--violet-bg)", color: "var(--violet-fg)" }}
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="17 1 21 5 17 9" />
                  <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                  <polyline points="7 23 3 19 7 15" />
                  <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                </svg>
              </span>
              <span className="chip chip-violet">
                {recurringShare}% das saídas
              </span>
            </div>
            <div className="mt-3">
              <p className="text-xs font-medium text-mute">Despesas fixas (recorrentes)</p>
              <p className="mt-1 font-display text-2xl font-bold tracking-tight text-ink tabular-nums">
                <AnimatedCurrency cents={summary.recurringExpenseCents} />
              </p>
            </div>
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${recurringShare}%`, background: "var(--violet-fg)" }}
                />
              </div>
              <p className="mt-1.5 text-xs text-mute">
                {listFilter === "recurring" ? "Filtro ativo · clique para limpar" : "Clique para filtrar recorrentes"}
              </p>
            </div>
          </button>
        </SpotlightCard>

        {/* Teto de Gastos */}
        <SpotlightCard className="card bento-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{
                background: budgetOver ? "var(--red-bg)" : "var(--amber-bg)",
                color: budgetOver ? "var(--red-fg)" : "var(--amber-fg)",
              }}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="5" />
                <circle cx="12" cy="12" r="1.5" />
              </svg>
            </span>
            <button
              type="button"
              onClick={() => {
                setBudgetDraft(budgetCents > 0 ? (budgetCents / 100).toFixed(2).replace(".", ",") : "");
                setEditingBudget((v) => !v);
              }}
              className="cursor-pointer text-xs font-semibold text-primary hover:underline"
            >
              {editingBudget ? "Cancelar" : budgetCents > 0 ? "Ajustar" : "Definir"}
            </button>
          </div>

          {editingBudget ? (
            <form onSubmit={handleSaveBudget} className="mt-3 flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex.: 4000,00"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="h-10 w-full rounded-lg border border-line-strong bg-bg px-3 text-sm text-ink outline-none focus:border-primary"
                autoFocus
              />
              <button
                type="submit"
                disabled={savingBudget}
                className="btn btn-primary spring-btn h-10 shrink-0 px-3.5 text-xs"
              >
                {savingBudget ? "..." : "OK"}
              </button>
            </form>
          ) : budgetCents > 0 ? (
            <>
              <div className="mt-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-mute">Teto de gastos mensal</p>
                  <span className={`chip ${budgetOver ? "chip-red" : budgetPercent >= 80 ? "chip-amber" : "chip-green"}`}>
                    {Math.round((summary.expenseCents / budgetCents) * 100)}%
                  </span>
                </div>
                <p className="mt-1 font-display text-2xl font-bold tracking-tight text-ink tabular-nums">
                  <AnimatedCurrency cents={budgetCents} />
                </p>
              </div>
              <div className="mt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
                  <div
                    className="h-full rounded-full transition-all duration-500"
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
              </div>
            </>
          ) : (
            <div className="mt-3">
              <p className="text-xs font-medium text-mute">Teto de gastos mensal</p>
              <p className="mt-1 font-display text-base font-bold text-ink">Sem limite definido</p>
              <p className="mt-1 text-xs leading-relaxed text-mute">
                Defina uma meta mensal para acompanhar o consumo em tempo real.
              </p>
            </div>
          )}
        </SpotlightCard>
      </section>

      {/* Dedicated PJ vs PF Received Breakdown */}
      <section className="card spring-card spring-d2">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">Recebidos PJ × Recebidos PF</h2>
              <p className="text-xs text-mute">
                Separação das entradas de {formatMonthLabel(month)} entre Pessoa Jurídica e Pessoa Física
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={() => openCreateModal("income", "pj")}
              className="btn spring-btn py-2 text-xs"
            >
              + Recebido PJ
            </button>
            <button
              type="button"
              onClick={() => openCreateModal("income", "pf")}
              className="btn spring-btn py-2 text-xs"
            >
              + Recebido PF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* PJ Tile */}
          <button
            type="button"
            onClick={() => {
              setScopeView("all");
              setListFilter((cur) => (cur === "income_pj" ? "all" : "income_pj"));
            }}
            className={`kpi-tile cursor-pointer p-4 text-left ${
              listFilter === "income_pj" ? "!border-primary !bg-primary-soft/60 ring-1 ring-primary/30" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-ink">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ background: "var(--blue-bg)", color: "var(--blue-fg)" }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="2" width="16" height="20" rx="2" />
                    <path d="M9 22v-4h6v4" />
                    <path d="M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" />
                  </svg>
                </span>
                <span>
                  <span className="block text-xs font-bold text-ink">Pessoa Jurídica (PJ)</span>
                  <span className="text-[11px] font-normal text-mute">Notas, projetos e consultorias</span>
                </span>
              </span>
              <span className="chip chip-blue">{pjIncomePercent}%</span>
            </div>
            <p className="mt-3 font-display text-2xl font-bold tracking-tight text-ink tabular-nums">
              <AnimatedCurrency cents={fullSummary.incomePjCents} />
            </p>
            <p className="mt-1 text-xs text-mute">
              Recebido: <strong className="font-semibold text-ink">{formatCurrencyBRL(fullSummary.paidIncomePjCents)}</strong>
              {fullSummary.pendingIncomePjCents > 0 && (
                <> · A receber: {formatCurrencyBRL(fullSummary.pendingIncomePjCents)}</>
              )}
            </p>
          </button>

          {/* PF Tile */}
          <button
            type="button"
            onClick={() => {
              setScopeView("all");
              setListFilter((cur) => (cur === "income_pf" ? "all" : "income_pf"));
            }}
            className={`kpi-tile cursor-pointer p-4 text-left ${
              listFilter === "income_pf"
                ? "!border-[var(--teal-fg)] !bg-[var(--teal-bg)]/45 ring-1 ring-[var(--teal-fg)]/30"
                : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-ink">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ background: "var(--teal-bg)", color: "var(--teal-fg)" }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                <span>
                  <span className="block text-xs font-bold text-ink">Pessoa Física (PF)</span>
                  <span className="text-[11px] font-normal text-mute">Salário, rendimentos e reembolsos</span>
                </span>
              </span>
              <span className="chip chip-teal">{pfIncomePercent}%</span>
            </div>
            <p className="mt-3 font-display text-2xl font-bold tracking-tight text-ink tabular-nums">
              <AnimatedCurrency cents={fullSummary.incomePfCents} />
            </p>
            <p className="mt-1 text-xs text-mute">
              Recebido: <strong className="font-semibold text-ink">{formatCurrencyBRL(fullSummary.paidIncomePfCents)}</strong>
              {fullSummary.pendingIncomePfCents > 0 && (
                <> · A receber: {formatCurrencyBRL(fullSummary.pendingIncomePfCents)}</>
              )}
            </p>
          </button>
        </div>

        {/* Proportional PJ vs PF Bar */}
        {fullSummary.incomeCents > 0 && (
          <div className="mt-3.5">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-bg">
              {pjIncomePercent > 0 && (
                <div
                  className="h-full transition-all duration-500"
                  style={{ width: `${pjIncomePercent}%`, background: "var(--primary)" }}
                  title={`PJ: ${pjIncomePercent}%`}
                />
              )}
              {pfIncomePercent > 0 && (
                <div
                  className="h-full transition-all duration-500"
                  style={{ width: `${pfIncomePercent}%`, background: "var(--teal-fg)" }}
                  title={`PF: ${pfIncomePercent}%`}
                />
              )}
            </div>
          </div>
        )}
      </section>

      {/* Quick Manual Entry Bar */}
      <section className="card spring-card spring-d2">
        <div className="mb-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">Lançamento rápido</h2>
              <p className="text-xs text-mute">Registre uma movimentação manual em segundos</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Recurring toggle */}
            <button
              type="button"
              onClick={() => setQRecurring((v) => !v)}
              aria-pressed={qRecurring}
              title="Marcar como lançamento recorrente mensal (gera os próximos 12 meses)"
              className={`spring-btn cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                qRecurring
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-line bg-bg text-mute hover:border-primary/40 hover:text-ink"
              }`}
            >
              ↻ Recorrente{qRecurring ? " (12m)" : ""}
            </button>

            {/* PF / PJ toggle */}
            <div className="inline-flex rounded-lg border border-line bg-bg p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setQScope("pf")}
                className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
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
                className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                  qScope === "pj"
                    ? "bg-[var(--blue-bg)] text-[var(--blue-fg)]"
                    : "text-mute hover:text-ink"
                }`}
              >
                PJ
              </button>
            </div>

            {/* Expense / Income toggle */}
            <div className="inline-flex flex-1 rounded-lg border border-line bg-bg p-0.5 text-xs font-semibold sm:flex-none">
              <button
                type="button"
                onClick={() => switchQuickType("expense")}
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 transition-colors sm:flex-none ${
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
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 transition-colors sm:flex-none ${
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

        <form onSubmit={handleQuickSubmit} className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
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
            className="h-11 rounded-lg border border-line bg-bg px-3.5 text-sm text-ink outline-none transition-colors focus:border-primary md:col-span-5"
          />
          <div className="relative md:col-span-2">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-mute">
              R$
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={qAmount}
              onChange={(e) => setQAmount(e.target.value)}
              className="h-11 w-full rounded-lg border border-line bg-bg pr-3 pl-9 text-sm text-ink outline-none transition-colors focus:border-primary"
            />
          </div>
          <select
            value={qCategory}
            onChange={(e) => setQCategory(e.target.value)}
            aria-label="Categoria"
            className="h-11 rounded-lg border border-line bg-bg px-3 text-sm text-ink outline-none transition-colors focus:border-primary md:col-span-3"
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
            className="btn btn-primary spring-btn h-11 w-full md:col-span-2"
          >
            {qSaving ? "Salvando..." : "Adicionar"}
          </button>
        </form>
      </section>

      {/* Analytics Row: Donut + Category Breakdown + 6-Month Cashflow */}
      <section className="spring-card spring-d3 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Expenses by Category with Interactive Donut */}
        <div className="card bento-card flex flex-col justify-between">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                  <path d="M22 12A10 10 0 0 0 12 2v10z" />
                </svg>
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-ink">Despesas por categoria</h2>
                <p className="text-xs text-mute">Clique no gráfico ou na lista para filtrar</p>
              </div>
            </div>
            {categoryFilter && (
              <button
                type="button"
                onClick={() => setCategoryFilter(null)}
                className="cursor-pointer text-xs font-semibold text-primary hover:underline"
              >
                Limpar filtro
              </button>
            )}
          </div>

          {summary.expenseByCategory.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-bg/50 px-4 text-center">
              <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-card text-mute shadow-xs">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                  <path d="M22 12A10 10 0 0 0 12 2v10z" />
                </svg>
              </span>
              <p className="text-sm font-semibold text-ink">Nenhuma despesa em {formatMonthLabel(month)}</p>
              <p className="mt-1 text-xs text-mute">
                Assim que você registrar saídas, o gráfico de rosca e o ranking aparecem aqui.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
              <CategoryDonut
                items={summary.expenseByCategory}
                totalCents={summary.expenseCents}
                activeCategory={categoryFilter}
                onSelect={setCategoryFilter}
              />
              <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
                {summary.expenseByCategory.slice(0, 6).map((cat) => {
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
                        <span className="flex min-w-0 items-center gap-2 font-semibold text-ink">
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white"
                            style={{ background: cat.color }}
                          >
                            <CategoryIcon category={cat.category} size={13} />
                          </span>
                          <span className="truncate">{cat.label}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-ink tabular-nums">
                          {formatCurrencyBRL(cat.totalCents)}{" "}
                          <span className="font-normal text-mute">({cat.percent}%)</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-bg">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(4, cat.percent)}%`, background: cat.color }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 6-Month Cashflow Chart */}
        <div className="card bento-card flex flex-col justify-between">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-ink">Fluxo dos últimos 6 meses</h2>
                <p className="text-xs text-mute">Passe o mouse para inspecionar ou clique para abrir</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-mute">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--green-fg)" }} />
                Receitas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--red-fg)" }} />
                Despesas
              </span>
            </div>
          </div>

          {/* Live Hover / Selected Month Summary Pill */}
          {activeTrendPoint && (
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-bg/60 px-3 py-2 text-xs">
              <span className="font-semibold text-ink">{formatMonthLabel(activeTrendPoint.monthKey)}</span>
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span style={{ color: "var(--green-fg)" }}>
                  +{formatCurrencyBRL(activeTrendPoint.incomeCents)}
                </span>
                <span style={{ color: "var(--red-fg)" }}>
                  −{formatCurrencyBRL(activeTrendPoint.expenseCents)}
                </span>
                <span className="font-bold text-ink">
                  Saldo: {formatCurrencyBRL(activeTrendPoint.balanceCents)}
                </span>
              </div>
            </div>
          )}

          <div className="relative rounded-xl border border-line/70 bg-bg/40 p-2.5">
            {!hasTrendData && (
              <p className="pointer-events-none absolute inset-x-0 top-10 text-center text-xs text-mute">
                Sem movimentações nos últimos 6 meses
              </p>
            )}
            <div className="grid h-40 grid-cols-6 items-end gap-1.5 sm:gap-2">
              {trend.map((pt) => {
                const incH = Math.round((pt.incomeCents / maxTrendCents) * 100);
                const expH = Math.round((pt.expenseCents / maxTrendCents) * 100);
                const isCurrent = pt.monthKey === month;
                return (
                  <button
                    key={pt.monthKey}
                    type="button"
                    onMouseEnter={() => setHoveredTrendMonth(pt.monthKey)}
                    onMouseLeave={() => setHoveredTrendMonth(null)}
                    onClick={() => {
                      if (pt.monthKey !== month) fetchMonth(pt.monthKey);
                    }}
                    className={`group flex h-full cursor-pointer flex-col items-center justify-end gap-2 rounded-xl px-1 py-2 transition-all duration-200 ${
                      isCurrent
                        ? "bg-card shadow-xs ring-1 ring-primary/40"
                        : "hover:bg-card/80"
                    }`}
                  >
                    <div className="flex h-24 w-full items-end justify-center gap-1 border-b border-line/70 pb-1">
                      <div
                        className="w-2.5 rounded-t-md transition-all duration-500 ease-out sm:w-3.5"
                        style={{
                          height: `${pt.incomeCents > 0 ? Math.max(10, incH) : 3}%`,
                          background: pt.incomeCents > 0 ? "var(--green-fg)" : "var(--line-strong)",
                          opacity: pt.incomeCents > 0 ? 0.92 : 0.35,
                        }}
                      />
                      <div
                        className="w-2.5 rounded-t-md transition-all duration-500 ease-out sm:w-3.5"
                        style={{
                          height: `${pt.expenseCents > 0 ? Math.max(10, expH) : 3}%`,
                          background: pt.expenseCents > 0 ? "var(--red-fg)" : "var(--line-strong)",
                          opacity: pt.expenseCents > 0 ? 0.88 : 0.35,
                        }}
                      />
                    </div>
                    <span
                      className={`font-mono text-[11px] ${
                        isCurrent ? "font-bold text-primary" : "font-medium text-mute group-hover:text-ink"
                      }`}
                    >
                      {pt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Transactions List */}
      <section className="card spring-card spring-d3">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", `Todos (${monthTransactions.length})`],
                ["income_pj", "Recebidos PJ"],
                ["income_pf", "Recebidos PF"],
                ["expense", "Despesas"],
                ["recurring", "↻ Recorrentes"],
                ["pending", "Pendentes"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setListFilter(key)}
                className={`spring-btn cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  listFilter === key
                    ? "bg-primary text-on-primary shadow-xs"
                    : "border border-line bg-bg text-mute hover:border-primary/40 hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
            {categoryFilter && (
              <span className="chip chip-primary inline-flex items-center gap-1">
                {getCategoryMeta(categoryFilter).label}
                <button
                  type="button"
                  onClick={() => setCategoryFilter(null)}
                  className="ml-0.5 cursor-pointer hover:opacity-75"
                  aria-label="Remover filtro de categoria"
                >
                  ×
                </button>
              </span>
            )}
          </div>

          <div className="relative w-full lg:w-72">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="search"
              placeholder="Buscar descrição, PJ/PF, categoria..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-lg border border-line bg-bg pr-3.5 pl-9 text-sm text-ink outline-none transition-colors focus:border-primary"
            />
          </div>
        </div>

        {loadingMonth ? (
          <div className="py-12 text-center text-sm text-mute">Carregando lançamentos...</div>
        ) : filteredTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-bg/40 px-4 py-12 text-center">
            <span className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <line x1="2" y1="10" x2="22" y2="10" />
              </svg>
            </span>
            <p className="font-display text-base font-bold text-ink">Nenhum lançamento encontrado</p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-mute">
              Use a barra de lançamento rápido acima ou clique no botão abaixo para registrar suas movimentações de{" "}
              {formatMonthLabel(month)}.
            </p>
            <button
              type="button"
              onClick={() => openCreateModal("expense")}
              className="btn btn-primary spring-btn mt-4 text-xs"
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
                  className="flex flex-col gap-2.5 rounded-xl px-1.5 py-3.5 transition-colors hover:bg-bg/60 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                      style={{ background: meta.color }}
                      title={meta.label}
                    >
                      <CategoryIcon category={tx.category} size={17} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-ink">{tx.title}</span>
                        <span className={`chip ${tx.scope === "pj" ? "chip-blue" : "chip-teal"}`}>
                          {tx.scope === "pj" ? "PJ" : "PF"}
                        </span>
                        {tx.isRecurring && <span className="chip chip-violet">↻ Recorrente</span>}
                        <span className="chip chip-slate">{meta.label}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-mute">
                        <span>{formatDateBr(tx.date)}</span>
                        <span>·</span>
                        <span>{getPaymentMethodLabel(tx.paymentMethod)}</span>
                        {tx.notes && (
                          <>
                            <span>·</span>
                            <span className="max-w-[280px] truncate">{tx.notes}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pl-[52px] sm:flex-nowrap sm:justify-end sm:pl-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => toggleStatus(tx)}
                      title="Clique para alternar entre Pago e Pendente"
                      className={`chip cursor-pointer transition-opacity hover:opacity-80 disabled:opacity-40 ${
                        tx.status === "paid" ? "chip-green" : "chip-amber"
                      }`}
                    >
                      {tx.status === "paid" ? (tx.type === "income" ? "Recebido" : "Pago") : "Pendente"}
                    </button>

                    <span
                      className="min-w-[108px] text-right font-display text-sm font-bold tabular-nums"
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
                        className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-mute transition-colors hover:bg-card hover:text-ink"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(tx)}
                        aria-label="Excluir lançamento"
                        className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-mute transition-colors hover:bg-[var(--red-bg)] hover:text-[var(--red-fg)]"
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
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-card p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ink">
                {editingTx ? "Editar lançamento" : "Novo lançamento"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-bg hover:text-ink"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="flex flex-col gap-3.5">
              {/* Type toggle */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-bg p-1">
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
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-bg p-1">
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
                  className="h-11 w-full rounded-lg border border-line bg-bg px-3.5 text-sm text-ink outline-none focus:border-primary"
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
                    className="h-11 w-full rounded-lg border border-line bg-bg px-3.5 text-sm text-ink outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mute">Data</label>
                  <input
                    type="date"
                    required
                    value={mDate}
                    onChange={(e) => setMDate(e.target.value)}
                    className="h-11 w-full rounded-lg border border-line bg-bg px-3.5 text-sm text-ink outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mute">Categoria</label>
                  <select
                    value={mCategory}
                    onChange={(e) => setMCategory(e.target.value)}
                    className="h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-primary"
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
                    className="h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-primary"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Recurring expense / income toggle */}
              <div className="rounded-xl border border-line bg-bg/70 p-3">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <span className="block text-xs font-semibold text-ink">
                      ↻ {mType === "expense" ? "Despesa recorrente (mensal fixa)" : "Receita recorrente (mensal fixa)"}
                    </span>
                    <span className="block text-[11px] text-mute">
                      {editingTx
                        ? "Marca este lançamento como custo/entrada recorrente mensal."
                        : "Cria automaticamente nos próximos meses como Pendente para você só dar baixa."}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={mRecurring}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setMRecurring(checked);
                      if (!editingTx) {
                        setMRepeat(checked ? (mRepeat <= 1 ? 12 : mRepeat) : 1);
                      }
                    }}
                    className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--primary)]"
                  />
                </label>

                {!editingTx && mRecurring && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                    <span className="mr-1 text-[11px] font-medium text-mute">Gerar por:</span>
                    {[6, 12, 24].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMRepeat(n)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                          mRepeat === n
                            ? "bg-primary text-on-primary"
                            : "border border-line bg-card text-mute hover:text-ink"
                        }`}
                      >
                        {n} meses
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mute">Status</label>
                  <select
                    value={mStatus}
                    onChange={(e) => setMStatus(e.target.value as FinanceStatus)}
                    className="h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-primary"
                  >
                    <option value="paid">{mType === "income" ? "Recebido" : "Pago"}</option>
                    <option value="pending">Pendente</option>
                  </select>
                </div>

                {!editingTx && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-mute">
                      {mRecurring ? "Meses da recorrência" : "Repetir / Parcelar (meses)"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={mRepeat}
                      onChange={(e) => setMRepeat(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
                      className="h-11 w-full rounded-lg border border-line bg-bg px-3.5 text-sm text-ink outline-none focus:border-primary"
                    />
                  </div>
                )}
              </div>

              {!editingTx && mRepeat > 1 && (
                <p className="rounded-xl bg-primary-soft px-3 py-2 text-xs text-primary">
                  {mRecurring
                    ? `Serão criados ${mRepeat} lançamentos mensais recorrentes de "${mTitle.trim() || "Despesa"}". Os meses futuros entram como Pendente.`
                    : `Serão criadas ${mRepeat} parcelas (ex.: "${mTitle.trim() || "Lançamento"} (1/${mRepeat})" até (${mRepeat}/${mRepeat})). Os meses futuros entram como Pendente.`}
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-mute">Observações (opcional)</label>
                <textarea
                  rows={2}
                  placeholder="Detalhes extras, NF, cliente, número da parcela..."
                  value={mNotes}
                  onChange={(e) => setMNotes(e.target.value)}
                  className="w-full rounded-lg border border-line bg-bg px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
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
                  className="btn spring-btn text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={mSaving}
                  className="btn btn-primary spring-btn text-sm"
                >
                  {mSaving ? "Salvando..." : editingTx ? "Salvar alterações" : "Salvar lançamento"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
