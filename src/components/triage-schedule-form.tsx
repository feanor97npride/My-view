"use client";

import type { TriageActions } from "@/components/use-triage-actions";

// Turns the e-mail in focus into a calendar event.
export default function TriageScheduleForm({ actions }: { actions: TriageActions }) {
  const { sched, setSched, confirmSchedule } = actions;
  if (!sched) return null;
  return (
    <form onSubmit={confirmSchedule} className="flex flex-col gap-3 rounded-2xl border border-line-strong p-4" style={{ background: "var(--surface-3)" }}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Novo evento no Google Agenda</span>
        <button type="button" onClick={() => setSched(null)} className="btn min-h-8 px-2.5 py-1 text-xs">Cancelar</button>
      </div>
      <label className="flex flex-col gap-1 text-xs text-mute">
        Título
        <input
          type="text"
          required
          value={sched.title}
          onChange={(e) => setSched({ ...sched, title: e.target.value })}
          className="min-h-10 rounded-xl border border-line-strong bg-card px-3 text-sm text-ink"
        />
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex w-full min-w-0 flex-1 flex-col gap-1 text-xs text-mute sm:w-auto sm:min-w-[200px]">
          Início
          <input
            type="datetime-local"
            required
            value={sched.start}
            onChange={(e) => setSched({ ...sched, start: e.target.value })}
            className="min-h-10 rounded-xl border border-line-strong bg-card px-3 text-sm text-ink"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-mute">
          Duração
          <select
            value={sched.minutes}
            onChange={(e) => setSched({ ...sched, minutes: Number(e.target.value) })}
            className="min-h-10 rounded-xl border border-line-strong bg-card px-3 text-sm text-ink"
          >
            <option value={30}>30 min</option>
            <option value={60}>1 hora</option>
            <option value={90}>1h30</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary min-h-10">Criar evento</button>
      </div>
    </form>
  );
}
