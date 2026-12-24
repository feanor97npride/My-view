"use client";

import type { RefObject } from "react";
import RefreshButton from "@/components/refresh-button";
import { plural } from "@/components/triage-ui";
import { tituloResumo, type Resumo } from "@/lib/triage";

type Props = {
  dateLine: string;
  resumo: Resumo;
  searchRef: RefObject<HTMLInputElement | null>;
  q: string;
  onSearch: (q: string) => void;
  canLoadMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
};

// Date, headline, search and the progress of the important e-mails.
export default function TriageHeader({ dateLine, resumo, searchRef, q, onSearch, canLoadMore, loadingMore, onLoadMore }: Props) {
  const title = tituloResumo(resumo);
  const done = resumo.importantesTotal ? resumo.importantesTriados / resumo.importantesTotal : 1;

  return (
    <header className="flex flex-wrap items-center justify-between gap-5">
      <div className="min-w-0 flex-1 basis-[320px]">
        <p className="flex flex-wrap items-center gap-2 text-sm capitalize text-mute">
          <span>{dateLine}</span>
          <span aria-hidden="true">·</span>
          <RefreshButton />
        </p>
        <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-tight md:text-[44px]">
          {title.total} <span style={{ color: "var(--k-acao)" }}>{title.destaque}</span>
        </h1>
      </div>
      <div className="flex w-full flex-wrap items-center gap-3 md:w-auto md:gap-4">
        <label className="min-w-0 flex-1 md:w-64 md:flex-none">
          <span className="sr-only">Buscar por remetente ou assunto</span>
          <input
            ref={searchRef}
            type="search"
            value={q}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Buscar remetente ou assunto ( / )"
            className="min-h-11 w-full rounded-2xl border border-line-strong bg-card px-4 text-base text-ink"
          />
        </label>
        {canLoadMore && (
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            title="Buscar mais e-mails não tratados no Gmail"
            className="btn spring-btn min-h-11 whitespace-nowrap disabled:opacity-60"
          >
            {loadingMore ? "Buscando…" : "+ Mais não tratados"}
          </button>
        )}
        <div className="flex items-center gap-3">
          <div
            role="img"
            aria-label={`${resumo.importantesTriados} de ${resumo.importantesTotal} importantes triados`}
            className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full"
            style={{ background: `conic-gradient(var(--k-acao) ${done * 360}deg, var(--line) 0)` }}
          >
            <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-bg font-display text-sm font-bold tabular-nums">
              {resumo.importantesTriados}/{resumo.importantesTotal}
            </span>
          </div>
          <div className="text-sm leading-tight">
            <div className="font-semibold">Importantes</div>
            <div className="text-mute">{plural(resumo.importantes, "restante", "restantes")}</div>
          </div>
        </div>
      </div>
    </header>
  );
}
