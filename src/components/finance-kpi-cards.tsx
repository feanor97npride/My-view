"use client";

import { useState } from "react";
import type { ListFilter, ScopeView } from "@/components/finance-shared";
import { AnimatedCurrency } from "@/components/finance-visuals";
import { SpotlightCard } from "@/components/mva-motion";
import { formatCurrencyBRL, type MonthSummary } from "@/lib/finance-model";

type Props = {
  summary: MonthSummary;
  scopeView: ScopeView;
  listFilter: ListFilter;
  budgetCents: number;
  onToggleRecurring: () => void;
  onBudgetSaved: (cents: number) => void;
  onError: (message: string | null) => void;
};

// Income, expenses, recurring expenses and the monthly budget (edited in place).
export default function FinanceKpiCards({
  summary,
  scopeView,
  listFilter,
  budgetCents,
  onToggleRecurring,
  onBudgetSaved,
  onError,
}: Props) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState("");
  const [savingBudget, setSavingBudget] = useState(false);

  const budgetPercent = budgetCents > 0 ? Math.min(100, Math.round((summary.expenseCents / budgetCents) * 100)) : 0;
  const budgetOver = budgetCents > 0 && summary.expenseCents > budgetCents;

  const recurringShare =
    summary.expenseCents > 0 ? Math.round((summary.recurringExpenseCents / summary.expenseCents) * 100) : 0;
  const incomePaidShare =
    summary.incomeCents > 0 ? Math.round((summary.paidIncomeCents / summary.incomeCents) * 100) : 0;
  const expensePaidShare =
    summary.expenseCents > 0 ? Math.round((summary.paidExpenseCents / summary.expenseCents) * 100) : 0;

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    setSavingBudget(true);
    onError(null);
    try {
      const res = await fetch("/api/finance/budget", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ budget: budgetDraft }),
      });
      const data = (await res.json()) as { budgetCents?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Erro ao salvar orçamento");
      onBudgetSaved(data.budgetCents ?? 0);
      setEditingBudget(false);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Erro ao salvar orçamento");
    } finally {
      setSavingBudget(false);
    }
  }

  return (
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
          onClick={onToggleRecurring}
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
  );
}
