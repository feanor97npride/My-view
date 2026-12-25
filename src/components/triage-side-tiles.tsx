"use client";

import { CARD, fill, plural } from "@/components/triage-ui";
import { decodeEntities } from "@/lib/email-view";
import { extractFinance, senderInfo, type Resumo, type TriItem } from "@/lib/triage";

type Props = {
  visible: TriItem[];
  resumo: Resumo;
  onFilter: (id: string) => void;
};

// Financeiro and Trabalho at a glance, next to the e-mail in focus.
export default function TriageSideTiles({ visible, resumo, onFilter }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section aria-label="Financeiro" className={`${CARD} flex flex-1 flex-col gap-2 border-0`} style={fill("financeiro")}>
        <span className="text-[13px] font-bold uppercase tracking-[0.06em]">Financeiro · {resumo.porCategoria.financeiro ?? 0}</span>
        {(() => {
          const f = visible
            .filter((i) => i.category === "financeiro" && i.inInbox !== false)
            .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));
          if (!f.length) return <span className="text-sm">Nenhuma cobrança por aqui.</span>;
          const fin = extractFinance(`${f[0].subject} ${decodeEntities(f[0].snippet)}`);
          return (
            <>
              <span className={`font-display font-bold leading-tight ${fin.valor ? "text-3xl tabular-nums" : "text-xl"}`}>
                {fin.valor ?? f[0].subject}
              </span>
              <span className="text-sm">
                {senderInfo(f[0].sender).nome} · {fin.vencimento ? `vence ${fin.vencimento}` : f[0].when}
                {f.length > 1 ? ` · +${f.length - 1}` : ""}
              </span>
              <button type="button" onClick={() => onFilter("financeiro")} className="mt-auto min-h-11 rounded-2xl px-4 text-sm font-bold" style={{ background: "var(--kt-financeiro)", color: "var(--k-financeiro)" }}>
                Ver financeiro
              </button>
            </>
          );
        })()}
      </section>

      <section aria-label="Trabalho" className={`${CARD} flex flex-col gap-2 border-0`} style={fill("trabalho")}>
        <span className="text-[13px] font-bold uppercase tracking-[0.06em]">Trabalho</span>
        <span className="font-display text-4xl font-bold leading-none tabular-nums">{resumo.porCategoria.trabalho ?? 0}</span>
        <span className="text-sm">{plural(new Set(visible.filter((i) => i.category === "trabalho" && i.inInbox !== false).map((i) => senderInfo(i.sender).email)).size, "remetente", "remetentes")}</span>
        <button type="button" onClick={() => onFilter("trabalho")} className="mt-1 min-h-11 rounded-2xl px-4 text-sm font-bold" style={{ background: "var(--kt-trabalho)", color: "var(--k-trabalho)" }}>
          Abrir mesa de trabalho
        </button>
      </section>
    </div>
  );
}
