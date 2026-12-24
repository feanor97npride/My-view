"use client";

import { useMemo } from "react";
import { Avatar, ExtLink, plural } from "@/components/triage-ui";
import type { TriageActions } from "@/components/use-triage-actions";
import { agruparInformativos, maisBarulhento, type TriItem } from "@/lib/triage";

type Props = {
  visible: TriItem[];
  informativos: TriItem[];
  unreadCount: number;
  actions: TriageActions;
  onShowAll: () => void;
};

// Newsletters and notices, grouped by sender and handled in bulk.
export default function TriageLightReading({ visible, informativos, unreadCount, actions, onShowAll }: Props) {
  const { aiSummary, setAiSummary, summarizing, summarizeInformativos, archiveInformativos, markInformativosRead, muteSender } = actions;
  const grupos = useMemo(() => agruparInformativos(visible), [visible]);
  const barulhento = maisBarulhento(grupos);
  const outros = grupos.filter((g) => g !== barulhento);

  return (
    <section id="leitura-leve" aria-label="Leitura leve" className="rounded-[28px] border border-line bg-card p-6" style={{ background: "var(--card)" }}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] font-bold">Leitura leve</h2>
          <p className="m-0 text-sm text-mute">{plural(informativos.length, "informativo", "informativos")}, sem decisão um a um</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={informativos.length === 0 || summarizing}
            onClick={summarizeInformativos}
            className="btn min-h-11 disabled:opacity-50"
          >
            {summarizing ? "Resumindo…" : "Resumir com IA"}
          </button>
          <button
            type="button"
            disabled={informativos.length === 0}
            onClick={archiveInformativos}
            className="btn spring-btn min-h-11 disabled:opacity-50"
          >
            {informativos.length === 0 ? "Tudo arquivado" : `Arquivar todos (${informativos.length})`}
          </button>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={markInformativosRead}
            className="btn btn-primary min-h-11 disabled:opacity-50"
          >
            {unreadCount === 0 ? "Tudo lido" : `Marcar ${unreadCount} como lidos`}
          </button>
        </div>
      </div>
      {aiSummary && (
        <div className="mb-5 flex flex-col gap-2 rounded-2xl p-4 text-sm" style={{ background: "var(--surface-3)" }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.06em] text-mute">Resumo dos informativos</span>
            <button type="button" onClick={() => setAiSummary(null)} className="btn min-h-8 px-2.5 py-1 text-xs">Fechar</button>
          </div>
          <p className="m-0 whitespace-pre-line leading-relaxed text-ink">{aiSummary}</p>
        </div>
      )}
      {informativos.length === 0 ? (
        <p className="m-0 text-mute">Nenhum informativo na janela.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {barulhento && (
            <article className="flex flex-col gap-2 rounded-[20px] p-5" style={{ background: "#f2f2fa", color: "#16172e" }}>
              <span className="text-[13px] font-bold uppercase tracking-[0.06em]" style={{ color: "#4b4d78" }}>Mais barulhento · {barulhento.qtd}</span>
              <span className="font-display text-xl font-bold">{barulhento.nome}</span>
              <span className="text-sm" style={{ color: "#3a3c5c" }}>{barulhento.assuntos.join(" · ")}</span>
              <div className="mt-auto flex flex-wrap items-center gap-4 pt-2">
                <ExtLink href={barulhento.url} className="text-sm font-semibold" style={{ color: "#3730a3" }}>Abrir o mais recente</ExtLink>
                {barulhento.email.includes("@") && (
                  <button
                    type="button"
                    onClick={() => muteSender(barulhento.email, barulhento.nome)}
                    className="cursor-pointer bg-transparent p-0 text-sm font-semibold"
                    style={{ color: "#4b4d78" }}
                  >
                    Silenciar
                  </button>
                )}
              </div>
            </article>
          )}
          {outros.slice(0, barulhento ? 2 : 3).map((g) => (
            <article key={g.email} className="flex flex-col gap-2 rounded-[20px] p-5" style={{ background: "var(--surface-3)" }}>
              <span className="flex items-center gap-2.5">
                <Avatar name={g.nome} cat="informativo" size={34} />
                <span className="min-w-0 flex-1 truncate font-semibold">{g.nome}</span>
                <span className="text-xs text-mute">{g.qtd > 1 ? `${g.qtd} e-mails` : g.ultimo}</span>
              </span>
              <span className="line-clamp-2 text-sm text-mute">{g.linha}</span>
              <div className="mt-auto flex flex-wrap items-center gap-4 pt-2">
                <ExtLink href={g.url} className="text-sm font-semibold">Abrir</ExtLink>
                {g.email.includes("@") && (
                  <button
                    type="button"
                    onClick={() => muteSender(g.email, g.nome)}
                    className="cursor-pointer bg-transparent p-0 text-sm font-semibold text-mute hover:text-ink"
                  >
                    Silenciar
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {outros.length > (barulhento ? 2 : 3) && (
        <button type="button" onClick={onShowAll} className="mt-4 min-h-11 bg-transparent p-0 text-sm font-semibold" style={{ color: "var(--link)" }}>
          Ver todos os {grupos.length} remetentes
        </button>
      )}
    </section>
  );
}
