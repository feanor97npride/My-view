"use client";

import { useMemo, useState } from "react";
import { CategoryDonut, CategoryIcon } from "@/components/finance-visuals";
import { buildMonthlyTrend, formatCurrencyBRL, formatMonthLabel, type FinanceTransaction, type MonthSummary } from "@/lib/finance-model";

type Props = {
  month: string;
  summary: MonthSummary;
  transactions: FinanceTransaction[]; // every loaded month, already limited to the chosen scope
  categoryFilter: string | null;
  onCategoryChange: (category: string | null) => void;
  onOpenMonth: (month: string) => void;
};

// Expenses by category and the cash flow of the last six months.
export default function FinanceAnalytics({ month, summary, transactions, categoryFilter, onCategoryChange, onOpenMonth }: Props) {
  const [hoveredTrendMonth, setHoveredTrendMonth] = useState<string | null>(null);
  const trend = useMemo(() => buildMonthlyTrend(transactions, month, 6), [transactions, month]);

  const activeTrendPoint = useMemo(() => {
    const target = hoveredTrendMonth ?? month;
    return trend.find((p) => p.monthKey === target) ?? trend[trend.length - 1] ?? null;
  }, [trend, hoveredTrendMonth, month]);

  const maxTrendCents = useMemo(
    () => Math.max(100, ...trend.flatMap((p) => [p.incomeCents, p.expenseCents])),
    [trend],
  );
  const hasTrendData = useMemo(
    () => trend.some((p) => p.incomeCents > 0 || p.expenseCents > 0),
    [trend],
  );

  return (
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
              onClick={() => onCategoryChange(null)}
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
              onSelect={onCategoryChange}
            />
            <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
              {summary.expenseByCategory.slice(0, 6).map((cat) => {
                const active = categoryFilter === cat.category;
                return (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => onCategoryChange(active ? null : cat.category)}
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
                    if (pt.monthKey !== month) onOpenMonth(pt.monthKey);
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
  );
}
