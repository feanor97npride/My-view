"use client";

import { useEffect, useState } from "react";
import {
  FOCUS_EVENT,
  formatMmSs,
  readFocusSession,
  startFocusTimer,
  writeFocusSession,
  type FocusSession,
} from "@/lib/focus-timer";

export default function FocusSidebarWidget({ collapsed = false }: { collapsed?: boolean }) {
  const [session, setSession] = useState<FocusSession | null>(null);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    const sync = () => {
      const s = readFocusSession();
      setSession(s);
      if (s) {
        const rem = s.paused ? s.remainingSec : Math.max(0, (s.endAtMs - Date.now()) / 1000);
        setRemaining(rem);
      } else {
        setRemaining(0);
      }
    };
    sync();
    window.addEventListener(FOCUS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(FOCUS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!session || session.paused) return;
    const id = setInterval(() => {
      const rem = Math.max(0, (session.endAtMs - Date.now()) / 1000);
      setRemaining(rem);
      if (rem <= 0) {
        writeFocusSession(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [session]);

  const togglePause = () => {
    if (!session) return;
    if (session.paused) {
      writeFocusSession({
        ...session,
        paused: false,
        endAtMs: Date.now() + session.remainingSec * 1000,
      });
    } else {
      const rem = Math.max(0, (session.endAtMs - Date.now()) / 1000);
      writeFocusSession({
        ...session,
        paused: true,
        remainingSec: rem,
      });
    }
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => (session ? togglePause() : startFocusTimer({ title: "Bloco de foco", minutes: 25 }))}
        title={session ? `Foco: ${formatMmSs(remaining)}` : "Iniciar foco de 25 min"}
        aria-label={session ? `Foco: ${formatMmSs(remaining)}` : "Iniciar foco de 25 min"}
        className={`spring-btn flex cursor-pointer items-center justify-center rounded-xl border py-2 text-xs font-semibold ${
          session
            ? "border-primary bg-primary-soft text-primary-ink"
            : "border-line bg-bg text-mute hover:bg-primary-soft hover:text-ink"
        }`}
      >
        <span className="font-mono text-[10px] tabular-nums">
          {session ? formatMmSs(remaining).slice(0, 2) + "m" : "▶"}
        </span>
      </button>
    );
  }

  if (!session) {
    return (
      <button
        type="button"
        onClick={() => startFocusTimer({ title: "Bloco de foco", minutes: 25 })}
        className="spring-btn flex w-full cursor-pointer items-center justify-between rounded-xl border border-line bg-bg px-3 py-2 text-xs font-medium text-mute transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-ink"
      >
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true">▶</span>
          <span>Foco 25 min</span>
        </span>
        <span className="font-mono text-[10px] text-mute">POMODORO</span>
      </button>
    );
  }

  const pct = session.durationSec > 0 ? Math.min(100, Math.round(((session.durationSec - remaining) / session.durationSec) * 100)) : 0;

  return (
    <div className="rounded-2xl border border-primary/40 bg-primary-soft/60 p-3 text-xs">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-primary-ink">
          <span className={session.paused ? "inline-flex h-2 w-2 rounded-full bg-amber-500" : "live-dot"} aria-hidden="true" />
          {session.paused ? "Pausado" : "Em foco"}
        </span>
        <span className="font-mono text-sm font-bold tabular-nums text-ink">{formatMmSs(remaining)}</span>
      </div>
      <p className="m-0 mb-2 truncate font-medium text-ink">{session.title}</p>
      <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={togglePause}
          className="btn spring-btn min-h-7 flex-1 px-2 py-0.5 text-[11px]"
        >
          {session.paused ? "Retomar" : "Pausar"}
        </button>
        <button
          type="button"
          onClick={() => writeFocusSession(null)}
          className="btn spring-btn min-h-7 px-2 py-0.5 text-[11px] text-mute"
        >
          Encerrar
        </button>
      </div>
    </div>
  );
}
