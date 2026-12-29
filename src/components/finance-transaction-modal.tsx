"use client";

import { useState } from "react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  parseCurrencyToCents,
  PAYMENT_METHODS,
  type FinanceScope,
  type FinanceStatus,
  type FinanceTransaction,
  type FinanceType,
  type PaymentMethod,
} from "@/lib/finance-model";

// Create / edit form. Mounted only while open, so its state always starts from the props.
export default function FinanceTransactionModal({
  editingTx,
  defaults,
  onClose,
  onUpdated,
  onCreated,
  notice,
}: {
  editingTx: FinanceTransaction | null;
  // Besides type, scope and date, the rest only pre-fills a new entry.
  defaults: {
    type: FinanceType;
    scope: FinanceScope;
    date: string;
    title?: string;
    amount?: string;
    category?: string;
    status?: FinanceStatus;
    paymentMethod?: PaymentMethod;
  };
  notice?: React.ReactNode;
  onClose: () => void;
  onUpdated: (tx: FinanceTransaction) => void;
  onCreated: (created: FinanceTransaction[], date: string, message: string) => Promise<void>;
}) {
  const [mType, setMType] = useState<FinanceType>(defaults.type);
  const [mScope, setMScope] = useState<FinanceScope>(defaults.scope);
  const [mRecurring, setMRecurring] = useState(editingTx?.isRecurring ?? false);
  const [mTitle, setMTitle] = useState(editingTx?.title ?? defaults.title ?? "");
  const [mAmount, setMAmount] = useState(editingTx ? (editingTx.amountCents / 100).toFixed(2).replace(".", ",") : (defaults.amount ?? ""));
  const [mCategory, setMCategory] = useState(
    editingTx?.category ?? defaults.category ?? (defaults.type === "income" ? (defaults.scope === "pj" ? "freelance" : "salario") : "alimentacao"),
  );
  const [mDate, setMDate] = useState(defaults.date);
  const [mStatus, setMStatus] = useState<FinanceStatus>(editingTx?.status ?? defaults.status ?? "paid");
  const [mMethod, setMMethod] = useState<PaymentMethod>(editingTx?.paymentMethod ?? defaults.paymentMethod ?? "pix");
  const [mNotes, setMNotes] = useState(editingTx?.notes ?? "");
  const [mRepeat, setMRepeat] = useState(1);
  const [mOpenEnded, setMOpenEnded] = useState(true);
  const [mSaving, setMSaving] = useState(false);
  const [mError, setMError] = useState<string | null>(null);

  const openEnded = !editingTx && mRecurring && mOpenEnded;
  const modalCategories = mType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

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
        onClose();
        onUpdated(data.transaction ?? editingTx);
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
            openEnded,
          }),
        });
        const data = (await res.json()) as { created?: FinanceTransaction[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? "Erro ao criar lançamento");
        const createdList = data.created ?? [];
        const message = openEnded
          ? "Recorrência mensal criada, sem data final!"
          : mRecurring && createdList.length > 1
            ? `Recorrência mensal criada (${createdList.length} meses)!`
            : createdList.length > 1
              ? `${createdList.length} lançamentos criados com sucesso!`
              : "Lançamento salvo!";
        await onCreated(createdList, mDate, message);
        onClose();
      }
    } catch (err) {
      setMError(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setMSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-card p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-ink">
            {editingTx ? "Editar lançamento" : "Novo lançamento"}
          </h2>
          <button
            type="button"
            onClick={() => onClose()}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-bg hover:text-ink"
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleModalSubmit} className="flex flex-col gap-3.5">
          {notice}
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
                    : "Entra todo mês como Pendente para você só dar baixa."}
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
                <span className="mr-1 text-[11px] font-medium text-mute">Repetir por:</span>
              {[0, 6, 12, 24].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === 0 ? openEnded : !openEnded && mRepeat === n}
                  onClick={() => {
                    setMOpenEnded(n === 0);
                    if (n > 0) setMRepeat(n);
                  }}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    (n === 0 ? openEnded : !openEnded && mRepeat === n)
                      ? "bg-primary text-on-primary"
                      : "border border-line bg-card text-mute hover:text-ink"
                  }`}
                >
                  {n === 0 ? "Sem data final" : `${n} meses`}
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

            {!editingTx && !openEnded && (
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

          {openEnded && (
          <p className="rounded-xl bg-primary-soft px-3 py-2 text-xs text-primary">
            Repete todo mês, sem data final. Os 12 primeiros já são criados; os seguintes copiam o último da série, inclusive o valor.
            Para encerrar, exclua um lançamento e escolha “este e futuros”.
          </p>
        )}

        {!editingTx && !openEnded && mRepeat > 1 && (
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
              onClick={() => onClose()}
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
  );
}
