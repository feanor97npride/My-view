"use client";

import { useState } from "react";
import { todayIsoInMonth } from "@/components/finance-shared";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  parseCurrencyToCents,
  type FinanceScope,
  type FinanceTransaction,
  type FinanceType,
} from "@/lib/finance-model";

type Props = {
  month: string;
  timeZone: string;
  onCreated: (created: FinanceTransaction[], message: string) => void;
  onError: (message: string | null) => void;
};

// One-line form to add a transaction without opening the full dialog.
export default function FinanceQuickEntry({ month, timeZone, onCreated, onError }: Props) {
  const [qType, setQType] = useState<FinanceType>("expense");
  const [qScope, setQScope] = useState<FinanceScope>("pf");
  const [qRecurring, setQRecurring] = useState(false);
  const [qTitle, setQTitle] = useState("");
  const [qAmount, setQAmount] = useState("");
  const [qCategory, setQCategory] = useState("alimentacao");
  const [qSaving, setQSaving] = useState(false);

  function switchQuickType(next: FinanceType) {
    setQType(next);
    setQCategory(next === "income" ? (qScope === "pj" ? "freelance" : "salario") : "alimentacao");
  }

  async function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = qTitle.trim();
    const cents = parseCurrencyToCents(qAmount);
    if (!title) {
      onError("Informe uma descrição no lançamento rápido.");
      return;
    }
    if (!cents) {
      onError("Informe um valor válido (ex.: 45,90).");
      return;
    }
    setQSaving(true);
    onError(null);
    try {
      const res = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: qType,
          scope: qScope,
          isRecurring: qRecurring,
          openEnded: qRecurring,
          title,
          amountCents: cents,
          category: qCategory,
          date: todayIsoInMonth(month, timeZone),
          status: "paid",
          paymentMethod: "pix",
        }),
      });
      const data = (await res.json()) as { created?: FinanceTransaction[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setQTitle("");
      setQAmount("");
      setQRecurring(false);
      onCreated(
        data.created ?? [],
        qRecurring
          ? `${qType === "income" ? "Receita" : "Despesa"} recorrente criada! Os próximos meses entram sozinhos.`
          : qType === "income"
            ? `Receita ${qScope.toUpperCase()} registrada!`
            : `Despesa ${qScope.toUpperCase()} registrada!`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : "Erro ao salvar lançamento");
    } finally {
      setQSaving(false);
    }
  }

  const quickCategories = qType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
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
            title="Marcar como lançamento recorrente mensal (repete todo mês, sem data final)"
            className={`spring-btn cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              qRecurring
                ? "border-primary bg-primary-soft text-primary"
                : "border-line bg-bg text-mute hover:border-primary/40 hover:text-ink"
            }`}
          >
            ↻ Recorrente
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
  );
}
