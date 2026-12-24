"use client";

import { plural } from "@/components/triage-ui";

type Props = {
  q: string;
  filtro: string | null;
  filtroLabel: string;
  readCount: number;
  canLoadMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onClearSearch: () => void;
  onClearFilter: () => void;
};

// Shown in place of the card when the queue is empty: no search result, empty queue or inbox done.
export default function TriageFocusEmpty({ q, filtro, filtroLabel, readCount, canLoadMore, loadingMore, onLoadMore, onClearSearch, onClearFilter }: Props) {
  if (q.trim()) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h2 className="font-display text-2xl font-bold">Nada encontrado</h2>
        <p className="m-0 text-mute">Nenhum e-mail com “{q}”.</p>
        <button type="button" className="btn" onClick={onClearSearch}>Limpar busca</button>
      </div>
    );
  }
  if (filtro) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h2 className="font-display text-2xl font-bold">{filtro === "aguardando" ? "Aguardando resposta" : `Nada em ${filtroLabel}`}</h2>
        <p className="m-0 text-mute">
          {filtro === "aguardando" ? "Essas conversas aparecem no bloco abaixo, sem cartão em foco." : "Nenhum e-mail nesta fila."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn" onClick={onClearFilter}>Limpar filtro</button>
          {filtro !== "aguardando" && canLoadMore && (
            <button type="button" disabled={loadingMore} onClick={onLoadMore} className="btn btn-primary spring-btn disabled:opacity-60">
              {loadingMore ? "Carregando…" : "Carregar e-mails anteriores"}
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-3">
      <h2 className="font-display text-3xl font-bold">{loadingMore ? "Buscando mais e-mails…" : "Tudo em dia"}</h2>
      <p className="m-0 text-mute">Você leu todos os e-mails que pedem atenção. {plural(readCount, "e-mail lido", "e-mails lidos")} na janela.</p>
      <div className="flex flex-wrap items-center gap-2">
        <a href="#leitura-leve" className="btn">Ir para a Leitura leve</a>
        {canLoadMore && (
          <button type="button" disabled={loadingMore} onClick={onLoadMore} className="btn btn-primary spring-btn disabled:opacity-60">
            {loadingMore ? "Carregando…" : "Carregar e-mails anteriores"}
          </button>
        )}
      </div>
    </div>
  );
}
