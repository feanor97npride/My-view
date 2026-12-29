"use client";

import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import FinanceTransactionModal from "@/components/finance-transaction-modal";
import { decodeEntities } from "@/lib/email-view";
import { formatCurrencyBRL, parseCurrencyToCents, type FinanceTransaction } from "@/lib/finance-model";
import { billDraft, type TriItem } from "@/lib/triage";

// The same amount on the same day is probably the same bill, however it was entered.
async function sameBill(amount: string, date: string): Promise<FinanceTransaction | null> {
  const cents = parseCurrencyToCents(amount);
  if (!cents || !date) return null;
  const res = await fetch(`/api/finance/transactions?month=${date.slice(0, 7)}`, { cache: "no-store" }).catch(() => null);
  if (!res?.ok) return null;
  const { transactions } = (await res.json()) as { transactions: FinanceTransaction[] };
  return transactions.find((t) => t.type === "expense" && t.date === date && t.amountCents === cents) ?? null;
}

// "Turn this billing e-mail into a bill": the usual form, filled with what the e-mail says, for the user to check.
export default function TriageBill({ item, timeZone }: { item: TriItem; timeZone: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState<FinanceTransaction | null>(null);
  const [saved, setSaved] = useState(false);
  const draft = billDraft({ ...item, snippet: decodeEntities(item.snippet) }, timeZone);
  const missing = [!draft.amount && "o valor", !draft.date && "o vencimento"].filter(Boolean).join(" e ");

  const start = async () => {
    setBusy(true);
    setExisting(await sameBill(draft.amount, draft.date));
    setBusy(false);
    setOpen(true);
  };

  if (saved) {
    return (
      <p role="status" className="mt-3 mb-0 text-sm font-semibold">
        ✓ Conta criada no <Link href="/financeiro">Financeiro</Link>
      </p>
    );
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={() => void start()} className="btn spring-btn mt-3 min-h-8 bg-card px-3 py-1 text-xs disabled:opacity-60">
        {busy ? "Abrindo…" : "💰 Criar conta a pagar"}
      </button>
      {open &&
        // On the body, and keys stay here: the triage shortcuts (A = archive...) must not act behind the form.
        createPortal(
          <div
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") setOpen(false);
            }}
          >
            <FinanceTransactionModal
              editingTx={null}
              defaults={{
                type: "expense",
                scope: "pf",
                category: "contas",
                status: "pending",
                paymentMethod: draft.boleto ? "boleto" : "pix",
                title: draft.title,
                amount: draft.amount,
                date: draft.date,
              }}
              notice={
                <>
                  {existing && (
                    <p role="alert" className="m-0 rounded-lg px-3 py-2 text-sm" style={{ background: "var(--red-bg)", color: "var(--red-fg)" }}>
                      Já existe &ldquo;{existing.title}&rdquo; de {formatCurrencyBRL(existing.amountCents)} nesse dia. Salvar cria outra.
                    </p>
                  )}
                  <p className="m-0 text-xs text-mute">
                    {missing ? `O e-mail não informa ${missing}: preencha antes de salvar.` : "Confira os dados lidos do e-mail antes de salvar."}
                  </p>
                </>
              }
              onClose={() => setOpen(false)}
              onUpdated={() => {}}
              onCreated={async () => setSaved(true)}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
