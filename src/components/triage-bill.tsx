"use client";

import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import FinanceTransactionModal from "@/components/finance-transaction-modal";
import { decodeEntities } from "@/lib/email-view";
import { formatCurrencyBRL, parseCurrencyToCents, type FinanceTransaction } from "@/lib/finance-model";
import type { BoletoRead } from "@/lib/boleto-pdf";
import { billDraft, type TriItem } from "@/lib/triage";

// Looks for a boleto in the first PDF attachments. "locked" wins over "none": it tells the user why.
async function readAttachments(item: TriItem): Promise<BoletoRead | null> {
  const pdfs = (item.attachments ?? []).filter((a) => a.mimeType === "application/pdf" || /\.pdf$/i.test(a.filename)).slice(0, 3);
  let result: BoletoRead | null = null;
  for (const pdf of pdfs) {
    const query = new URLSearchParams({ messageId: item.id, attachmentId: pdf.id });
    const res = await fetch(`/api/emails/boleto?${query}`).catch(() => null);
    const read: BoletoRead = res?.ok ? await res.json() : { status: "none" };
    if (read.status === "found") return read;
    if (result?.status !== "locked") result = read;
  }
  return result;
}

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
  const [pdf, setPdf] = useState<BoletoRead | null>(null);
  const fromText = billDraft({ ...item, snippet: decodeEntities(item.snippet) }, timeZone);
  // What the boleto says counts over what the e-mail text says.
  const merge = (read: BoletoRead | null) =>
    read?.status === "found"
      ? {
          ...fromText,
          boleto: true,
          amount: read.amountCents ? (read.amountCents / 100).toFixed(2).replace(".", ",") : fromText.amount,
          date: read.date ?? fromText.date,
        }
      : fromText;
  const draft = merge(pdf);
  const source =
    pdf?.status === "found"
      ? "Dados lidos do boleto em PDF. Confira antes de salvar."
      : pdf?.status === "locked"
        ? "O PDF pede senha e não foi lido. Confira os dados antes de salvar."
        : pdf
          ? "Não achei a linha do boleto no PDF. Confira os dados antes de salvar."
          : "Confira os dados lidos do e-mail antes de salvar.";
  const missing = [!draft.amount && "o valor", !draft.date && "o vencimento"].filter(Boolean).join(" e ");

  const start = async () => {
    setBusy(true);
    const read = await readAttachments(item);
    const next = merge(read);
    setPdf(read);
    setExisting(await sameBill(next.amount, next.date));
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
        {busy ? "Lendo…" : "💰 Criar conta a pagar"}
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
                    {missing ? `Não encontrei ${missing}: preencha antes de salvar.` : source}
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
