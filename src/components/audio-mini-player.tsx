"use client";

import { useSyncExternalStore } from "react";
import {
  getSpeechState,
  seekSpeech,
  setSpeechRate,
  stopSpeaking,
  subscribeSpeech,
  togglePauseSpeech,
  type SpeechRate,
} from "@/lib/voice";

const RATES: SpeechRate[] = [1, 1.25, 1.5, 2];

export default function AudioMiniPlayer() {
  const s = useSyncExternalStore(subscribeSpeech, getSpeechState, getSpeechState);

  if (!s.active) return null;

  const pct = s.chunkTotal > 0 ? Math.min(100, Math.round((s.chunkIndex / s.chunkTotal) * 100)) : 0;
  const nextRate = RATES[(RATES.indexOf(s.rate) + 1) % RATES.length];

  return (
    <aside
      aria-label="Player de áudio"
      className="theme-ink toast-enter fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex flex-col gap-2.5 rounded-2xl border border-line-strong p-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.4)] md:inset-x-auto md:right-5 md:bottom-5 md:w-[360px]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={s.paused ? "inline-flex h-2 w-2 rounded-full bg-amber-400" : "live-dot"}
            aria-hidden="true"
          />
          <span className="truncate font-display text-xs font-semibold text-ink">
            {s.preparing ? "Preparando áudio…" : s.title || "Reproduzindo áudio"}
          </span>
        </div>
        <span className="shrink-0 font-mono text-[10px] tabular-nums text-mute">
          {s.chunkIndex}/{Math.max(1, s.chunkTotal)}
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${Math.max(8, pct)}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSpeechRate(nextRate)}
            title="Alterar velocidade (1x, 1.25x, 1.5x, 2x)"
            className="spring-btn cursor-pointer rounded-lg border border-line-strong bg-card px-2 py-1 font-mono text-[11px] font-semibold text-ink hover:border-primary"
          >
            {s.rate}x
          </button>
          <button
            type="button"
            onClick={() => seekSpeech(-15)}
            disabled={s.preparing}
            title="Voltar 15 segundos"
            className="spring-btn cursor-pointer rounded-lg border border-line-strong bg-card px-2 py-1 font-mono text-[10.5px] font-semibold text-mute hover:border-primary hover:text-ink disabled:opacity-40"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => seekSpeech(15)}
            disabled={s.preparing}
            title="Avançar 15 segundos"
            className="spring-btn cursor-pointer rounded-lg border border-line-strong bg-card px-2 py-1 font-mono text-[10.5px] font-semibold text-mute hover:border-primary hover:text-ink disabled:opacity-40"
          >
            +15s
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePauseSpeech}
            disabled={s.preparing}
            className="spring-btn cursor-pointer rounded-lg border border-line-strong bg-card px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary disabled:opacity-50"
          >
            {s.paused ? "▶" : "⏸"}
          </button>
          <button
            type="button"
            onClick={stopSpeaking}
            title="Parar áudio"
            className="spring-btn cursor-pointer rounded-lg border border-line-strong bg-card px-2.5 py-1 text-xs font-semibold text-mute hover:border-red-400 hover:text-ink"
          >
            ⏹
          </button>
        </div>
      </div>
    </aside>
  );
}
