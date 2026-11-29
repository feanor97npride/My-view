"use client";

import { useSyncExternalStore } from "react";
import {
  getSpeechState,
  setSpeechRate,
  stopSpeaking,
  subscribeSpeech,
  togglePauseSpeech,
  type SpeechRate,
} from "@/lib/voice";

const RATES: SpeechRate[] = [1, 1.25, 1.5];

export default function AudioMiniPlayer() {
  const s = useSyncExternalStore(subscribeSpeech, getSpeechState, getSpeechState);

  if (!s.active) return null;

  const pct = s.chunkTotal > 0 ? Math.min(100, Math.round((s.chunkIndex / s.chunkTotal) * 100)) : 0;
  const nextRate = RATES[(RATES.indexOf(s.rate) + 1) % RATES.length];

  return (
    <aside
      aria-label="Player de áudio"
      className="theme-ink toast-enter fixed right-4 bottom-20 z-40 flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2.5 rounded-2xl border border-line-strong p-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.4)] md:bottom-5"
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

      <div className="h-1 w-full overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${Math.max(8, pct)}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setSpeechRate(nextRate)}
          title="Alterar velocidade de reprodução"
          className="spring-btn cursor-pointer rounded-lg border border-line-strong bg-card px-2 py-1 font-mono text-[11px] font-semibold text-ink hover:border-primary"
        >
          {s.rate}x
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePauseSpeech}
            disabled={s.preparing}
            className="spring-btn cursor-pointer rounded-lg border border-line-strong bg-card px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary disabled:opacity-50"
          >
            {s.paused ? "▶ Retomar" : "⏸ Pausar"}
          </button>
          <button
            type="button"
            onClick={stopSpeaking}
            className="spring-btn cursor-pointer rounded-lg border border-line-strong bg-card px-2.5 py-1 text-xs font-semibold text-mute hover:border-red-400 hover:text-ink"
          >
            ⏹ Parar
          </button>
        </div>
      </div>
    </aside>
  );
}
