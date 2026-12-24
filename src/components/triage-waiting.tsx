"use client";

import { CARD, ExtLink, NEUTRAL, plural, type Waiting } from "@/components/triage-ui";
import { senderInfo, type TriItem } from "@/lib/triage";

type Props = {
  waiting: Waiting[] | null; // null = could not be read
  waitingError: string | null;
  awaitingDays: number;
  drafted: Record<string, boolean>;
  onFollowup: (w: Waiting) => void;
  pessoal: TriItem[]; // unread personal e-mails
};

// People who owe an answer, and unread personal e-mails.
export default function TriageWaiting({ waiting, waitingError, awaitingDays, drafted, onFollowup, pessoal }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section aria-label="Aguardando resposta" className={`${CARD} flex flex-col gap-2 border-2 border-dashed border-line-strong`} style={NEUTRAL}>
        <span className="text-[13px] font-bold uppercase tracking-[0.06em] text-mute">Aguardando resposta · {waiting ? waiting.length : "–"}</span>
        {waitingError && <p className="m-0 text-sm text-mute">Não foi possível ler os enviados: {waitingError}</p>}
        {waiting && waiting.length === 0 && <p className="m-0 text-sm text-mute">Ninguém te devendo resposta (prazo de {plural(awaitingDays, "dia", "dias")}).</p>}
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {waiting?.slice(0, 3).map((w) => (
            <li key={w.threadId} className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-sm">
                <span className="block truncate font-semibold">{w.to}</span>
                <span className="block truncate text-mute">há {plural(w.dias, "dia", "dias")} · {w.subject}</span>
              </span>
              {drafted[w.threadId] ? (
                <ExtLink href={w.url} className="btn min-h-9 shrink-0 px-3 py-1.5 text-[13px] no-underline">Abrir ↗</ExtLink>
              ) : (
                <button
                  type="button"
                  onClick={() => onFollowup(w)}
                  className="btn min-h-9 shrink-0 px-3 py-1.5 text-[13px]"
                >
                  Cobrar
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Pessoal" className={`${CARD} flex flex-col gap-1`} style={NEUTRAL}>
        <span className="text-[13px] font-bold uppercase tracking-[0.06em] text-mute">Pessoal</span>
        {pessoal.length === 0 ? (
          <>
            <span className="font-display text-4xl font-bold leading-none" style={{ color: "var(--k-pessoal)" }}>0</span>
            <span className="text-sm text-mute">Nada pendente. Aproveite.</span>
          </>
        ) : (
          <>
            <span className="font-display text-4xl font-bold leading-none tabular-nums">{pessoal.length}</span>
            <span className="truncate text-sm text-mute">Mais recente: {senderInfo(pessoal[0].sender).nome}</span>
          </>
        )}
      </section>
    </div>
  );
}
