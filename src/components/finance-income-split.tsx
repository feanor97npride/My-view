"use client";

import type { ListFilter } from "@/components/finance-shared";
import { AnimatedCurrency } from "@/components/finance-visuals";
import { formatCurrencyBRL, formatMonthLabel, type FinanceScope, type MonthSummary } from "@/lib/finance-model";

type Props = {
  month: string;
  summary: MonthSummary; // always the whole month, whatever the PF/PJ switcher says
  listFilter: ListFilter;
  onToggleFilter: (filter: "income_pj" | "income_pf") => void;
  onCreate: (scope: FinanceScope) => void;
};

// Income received as a company (PJ) versus as a person (PF).
export default function FinanceIncomeSplit({ month, summary, listFilter, onToggleFilter, onCreate }: Props) {
  const pjIncomePercent =
    summary.incomeCents > 0 ? Math.round((summary.incomePjCents / summary.incomeCents) * 100) : 0;
  const pfIncomePercent = summary.incomeCents > 0 ? Math.max(0, 100 - pjIncomePercent) : 0;

  return (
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
            onClick={() => onCreate("pj")}
            className="btn spring-btn py-2 text-xs"
          >
            + Recebido PJ
          </button>
          <button
            type="button"
            onClick={() => onCreate("pf")}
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
          onClick={() => onToggleFilter("income_pj")}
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
            <AnimatedCurrency cents={summary.incomePjCents} />
          </p>
          <p className="mt-1 text-xs text-mute">
            Recebido: <strong className="font-semibold text-ink">{formatCurrencyBRL(summary.paidIncomePjCents)}</strong>
            {summary.pendingIncomePjCents > 0 && (
              <> · A receber: {formatCurrencyBRL(summary.pendingIncomePjCents)}</>
            )}
          </p>
        </button>

        {/* PF Tile */}
        <button
          type="button"
          onClick={() => onToggleFilter("income_pf")}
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
            <AnimatedCurrency cents={summary.incomePfCents} />
          </p>
          <p className="mt-1 text-xs text-mute">
            Recebido: <strong className="font-semibold text-ink">{formatCurrencyBRL(summary.paidIncomePfCents)}</strong>
            {summary.pendingIncomePfCents > 0 && (
              <> · A receber: {formatCurrencyBRL(summary.pendingIncomePfCents)}</>
            )}
          </p>
        </button>
      </div>

      {/* Proportional PJ vs PF Bar */}
      {summary.incomeCents > 0 && (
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
  );
}
