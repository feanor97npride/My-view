"use client";

import { AnimatedCurrency } from "@/components/finance-visuals";
import type { ScopeView } from "@/components/finance-shared";
import { SpotlightCard } from "@/components/mva-motion";
import { currentMonthKey, formatCurrencyBRL, formatMonthLabel, shiftMonthKey, type MonthSummary } from "@/lib/finance-model";

type Props = {
  month: string;
  timeZone: string;
  summary: MonthSummary;
  scopeView: ScopeView;
  loadingMonth: boolean;
  canExport: boolean;
  onExport: () => void;
  onCreate: () => void;
  onScopeChange: (scope: ScopeView) => void;
  onMonthChange: (month: string) => void;
};

// Top banner: balance, savings ring, PF/PJ switcher and month selector.
export default function FinanceHero({
  month,
  timeZone,
  summary,
  scopeView,
  loadingMonth,
  canExport,
  onExport,
  onCreate,
  onScopeChange,
  onMonthChange,
}: Props) {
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

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (healthPct / 100) * ringCircumference;

  return (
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
              onClick={onExport}
              disabled={!canExport}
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
              onClick={onCreate}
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
                onClick={() => onScopeChange(key)}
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
            {month !== currentMonthKey(new Date(), timeZone) && (
              <button
                type="button"
                onClick={() => onMonthChange(currentMonthKey(new Date(), timeZone))}
                className="btn spring-btn py-1.5 text-xs"
              >
                Mês atual
              </button>
            )}
            <div className="inline-flex flex-1 items-center justify-between rounded-xl border border-line bg-bg p-1 sm:flex-none">
              <button
                type="button"
                onClick={() => onMonthChange(shiftMonthKey(month, -1))}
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
                onClick={() => onMonthChange(shiftMonthKey(month, 1))}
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
  );
}
