"use client";

import { useMemo, useState } from "react";
import type { ListFilter } from "@/components/finance-shared";
import { CategoryIcon } from "@/components/finance-visuals";
import { formatCurrencyBRL, formatMonthLabel, getCategoryMeta, getPaymentMethodLabel, type FinanceTransaction } from "@/lib/finance-model";

type Props = {
  month: string;
  transactions: FinanceTransaction[]; // the month on screen, already sorted
  loading: boolean;
  busyId: string | null;
  listFilter: ListFilter;
  categoryFilter: string | null;
  onFilterChange: (filter: ListFilter) => void;
  onClearCategory: () => void;
  onToggleStatus: (tx: FinanceTransaction) => void;
  onEdit: (tx: FinanceTransaction) => void;
  onDelete: (tx: FinanceTransaction) => void;
  onCreate: () => void;
};

function formatDateBr(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${m[3]}/${m[2]}`;
}

// The month's transactions, with filters and search.
export default function FinanceTransactionList({
  month,
  transactions,
  loading,
  busyId,
  listFilter,
  categoryFilter,
  onFilterChange,
  onClearCategory,
  onToggleStatus,
  onEdit,
  onDelete,
  onCreate,
}: Props) {
  const [search, setSearch] = useState("");

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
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
  }, [transactions, listFilter, categoryFilter, search]);

  return (
    <section className="card spring-card spring-d3">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", `Todos (${transactions.length})`],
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
              onClick={() => onFilterChange(key)}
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
                onClick={onClearCategory}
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

      {loading ? (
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
            onClick={onCreate}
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
                    onClick={() => onToggleStatus(tx)}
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
                      onClick={() => onEdit(tx)}
                      aria-label="Editar lançamento"
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-mute transition-colors hover:bg-card hover:text-ink"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDelete(tx)}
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
  );
}
