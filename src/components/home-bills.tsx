"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ActionToast, BentoCard, type ToastAction } from "@/components/ui";
import { formatCurrencyBRL, type Bills, type FinanceTransaction } from "@/lib/finance-model";

const SHOWN = 5;
const day = (key: string) => key.split("-").reverse().slice(0, 2).join("/");

export default function HomeBills({ bills, todayKey }: { bills: Bills | null; todayKey: string }) {
  const router = useRouter();
  const [paid, setPaid] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastAction | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const setStatus = async (id: string, status: "paid" | "pending") => {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/finance/transactions/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `Erro ${res.status}`);
      setPaid((current) => {
        const next = new Set(current);
        if (status === "paid") next.add(id);
        else next.delete(id);
        return next;
      });
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha de conexão.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const pay = async (tx: FinanceTransaction) => {
    if (!(await setStatus(tx.id, "paid"))) return;
    if (timer.current) clearTimeout(timer.current);
    setToast({
      label: `"${tx.title}" marcada como paga`,
      undo: async () => {
        await setStatus(tx.id, "pending");
      },
    });
    timer.current = setTimeout(() => setToast(null), 6000);
  };

  const open = bills ? [...bills.overdue, ...bills.upcoming].filter((t) => !paid.has(t.id)) : [];
  const total = open.reduce((s, t) => s + t.amountCents, 0);

  return (
    <BentoCard aria-label="Contas a vencer" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">Contas a vencer</h2>
        <Link href="/financeiro" className="text-sm font-semibold">Ver Financeiro</Link>
      </div>
      {!bills ? (
        <p className="m-0 text-sm text-mute">Não foi possível ler o Financeiro agora.</p>
      ) : open.length === 0 ? (
        <p className="m-0 text-sm text-mute">Nada atrasado nem vencendo nos próximos 7 dias.</p>
      ) : (
        <>
          <p className="m-0 text-[13px] text-mute">
            {open.length} {open.length === 1 ? "conta pendente" : "contas pendentes"} · {formatCurrencyBRL(total)}
          </p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {open.slice(0, SHOWN).map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-bg px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{t.title}</span>
                  <span className="text-xs" style={{ color: t.date < todayKey ? "var(--red-fg)" : "var(--mute)" }}>
                    {t.date < todayKey ? "Atrasada desde" : t.date === todayKey ? "Vence hoje," : "Vence em"} {day(t.date)}
                  </span>
                </span>
                <span className="text-sm font-semibold tabular-nums">{formatCurrencyBRL(t.amountCents)}</span>
                <button type="button" disabled={busy !== null} onClick={() => void pay(t)} className="btn spring-btn min-h-8 px-2 py-0.5 text-xs disabled:opacity-50">
                  {busy === t.id ? "Salvando…" : "Marcar paga"}
                </button>
              </li>
            ))}
          </ul>
          {open.length > SHOWN && <p className="m-0 text-xs text-mute">E mais {open.length - SHOWN} no Financeiro.</p>}
        </>
      )}
      {error && <p role="alert" className="m-0 text-xs" style={{ color: "var(--red-fg)" }}>{error}</p>}
      <ActionToast toast={toast} onDismiss={() => setToast(null)} />
    </BentoCard>
  );
}
