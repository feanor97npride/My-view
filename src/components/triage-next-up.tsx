"use client";

import { CARD, ExtLink, NEUTRAL, type CategoryView } from "@/components/triage-ui";
import { filaOf, senderInfo, type TriItem } from "@/lib/triage";

type Props = {
  items: TriItem[];
  filtro: string | null;
  view: CategoryView;
  canAdvance: boolean;
  onNext: () => void;
  onFocus: (id: string) => void;
  onTask: (item: TriItem) => void;
};

// The next e-mails in the queue.
export default function TriageNextUp({ items, filtro, view, canAdvance, onNext, onFocus, onTask }: Props) {
  return (
    <section aria-label="A seguir" className={`${CARD} min-w-0 lg:col-span-2`} style={NEUTRAL}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-display text-3xl font-bold tabular-nums" style={{ color: "var(--k-acao)" }}>{items.length}</span>
          <div>
            <h2 className="font-display text-xl font-bold">A seguir: precisa de você</h2>
            <p className="m-0 text-sm text-mute">{filtro ? `Fila: ${view.labelOf(filtro)}` : "Os próximos não lidos por prioridade"}</p>
          </div>
        </div>
        <button type="button" onClick={onNext} disabled={!canAdvance} className="btn min-h-11 disabled:opacity-50">Próximo →</button>
      </div>
      {items.length === 0 && <p className="m-0 text-mute">Nada na fila.</p>}
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {items.map((m) => (
          <li key={m.id} className="flex items-stretch gap-3 rounded-2xl p-3" style={{ background: "var(--surface-3)" }}>
            <span
              aria-hidden="true"
              className="w-1.5 shrink-0 rounded-full"
              style={{ background: view.tileFill(view.isCustom(m.category) ? m.category : filaOf(m.category)).background }}
            />
            <button type="button" onClick={() => onFocus(m.id)} className="min-w-0 flex-1 bg-transparent p-0 text-left text-ink">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-semibold">{senderInfo(m.sender).nome}</span>
                <span className="shrink-0 text-xs tabular-nums text-mute">
                  {(m.attachments?.length ?? 0) > 0 && (
                    <span className="mr-1.5" title={`${m.attachments!.length} ${m.attachments!.length === 1 ? "anexo" : "anexos"}`}>
                      📎
                    </span>
                  )}
                  {m.when}
                </span>
              </span>
              <span className="block truncate text-sm text-mute">{m.subject}</span>
              <span className="sr-only">Colocar em foco</span>
            </button>
            <button
              type="button"
              disabled={!!m.clickupTaskId}
              onClick={() => onTask(m)}
              className="btn hidden min-h-9 self-center px-3 py-1.5 text-[13px] disabled:opacity-50 sm:inline-flex"
            >
              → ClickUp
            </button>
            <ExtLink href={m.url} className="btn hidden min-h-9 self-center px-3 py-1.5 text-[13px] no-underline sm:inline-flex">Responder</ExtLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
