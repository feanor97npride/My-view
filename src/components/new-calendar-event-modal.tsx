"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type CalOption = { id: string; name: string; primary: boolean };
type RecurrenceFrequency = "none" | "daily" | "weekdays" | "weekly" | "biweekly" | "monthly" | "yearly";
type RecurrenceEndMode = "never" | "until" | "count";

const WEEKDAYS = [
  { code: "SU", label: "Dom" },
  { code: "MO", label: "Seg" },
  { code: "TU", label: "Ter" },
  { code: "WE", label: "Qua" },
  { code: "TH", label: "Qui" },
  { code: "FR", label: "Sex" },
  { code: "SA", label: "Sáb" },
] as const;

function weekdayCodeForDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return "MO";
  const idx = new Date(y, m - 1, d).getDay();
  return WEEKDAYS[idx]?.code ?? "MO";
}

function todayLocalDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nextRoundHour(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:00`;
}

function addMinutesToTime(dateStr: string, timeStr: string, minutes: number): { startIso: string; endIso: string } | null {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  const start = new Date(y, m - 1, d, hh, mm, 0, 0);
  const end = new Date(start.getTime() + minutes * 60_000);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

export default function NewCalendarEventModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [date, setDate] = useState(todayLocalDate);
  const [endDate, setEndDate] = useState(todayLocalDate);
  const [startTime, setStartTime] = useState(nextRoundHour);
  const [durationMin, setDurationMin] = useState(60);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("none");
  const [byDays, setByDays] = useState<string[]>([]);
  const [endMode, setEndMode] = useState<RecurrenceEndMode>("never");
  const [untilDate, setUntilDate] = useState("");
  const [count, setCount] = useState(12);
  const [location, setLocation] = useState("");
  const [attendeesRaw, setAttendeesRaw] = useState("");
  const [description, setDescription] = useState("");
  const [calendarId, setCalendarId] = useState("primary");
  const [calendars, setCalendars] = useState<CalOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ date?: string; title?: string }>).detail;
      const targetDate = detail?.date && /^\d{4}-\d{2}-\d{2}$/.test(detail.date) ? detail.date : todayLocalDate();
      setTitle(detail?.title ?? "");
      setAllDay(false);
      setDate(targetDate);
      setEndDate(targetDate);
      setStartTime(nextRoundHour());
      setDurationMin(60);
      setFrequency("none");
      setByDays([weekdayCodeForDate(targetDate)]);
      setEndMode("never");
      setUntilDate("");
      setCount(12);
      setLocation("");
      setAttendeesRaw("");
      setDescription("");
      setError(null);
      setCreatedLink(null);
      setOpen(true);
      setTimeout(() => titleRef.current?.focus(), 20);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
    };

    window.addEventListener("myview:open-new-event", onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("myview:open-new-event", onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open || calendars.length > 0) return;
    fetch("/api/calendar/events")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { calendars?: CalOption[] } | null) => {
        if (d?.calendars && d.calendars.length > 0) {
          setCalendars(d.calendars);
          const primary = d.calendars.find((c) => c.primary);
          if (primary) setCalendarId(primary.id);
        }
      })
      .catch(() => {});
  }, [open, calendars.length]);

  if (!open) return null;

  const toggleDay = (code: string) => {
    setByDays((prev) => {
      if (prev.includes(code)) {
        return prev.length > 1 ? prev.filter((d) => d !== code) : prev;
      }
      return [...prev, code];
    });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setError(null);
    setSaving(true);

    const attendees = attendeesRaw
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.includes("@"));

    const recurrence =
      frequency === "none"
        ? undefined
        : {
            frequency,
            byDays: frequency === "weekly" || frequency === "biweekly" ? byDays : undefined,
            endMode,
            untilDate: endMode === "until" ? untilDate : undefined,
            count: endMode === "count" ? count : undefined,
          };

    try {
      let body: Record<string, unknown>;
      if (allDay) {
        body = {
          title: title.trim(),
          allDay: true,
          date,
          endDate: endDate >= date ? endDate : date,
          location: location.trim(),
          description: description.trim(),
          attendees,
          recurrence,
          calendarId,
        };
      } else {
        const range = addMinutesToTime(date, startTime, durationMin);
        if (!range) {
          setError("Informe uma data e horário válidos.");
          setSaving(false);
          return;
        }
        body = {
          title: title.trim(),
          allDay: false,
          startIso: range.startIso,
          endIso: range.endIso,
          location: location.trim(),
          description: description.trim(),
          attendees,
          recurrence,
          calendarId,
        };
      }

      const res = await fetch("/api/calendar/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; link?: string | null; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? `Erro ${res.status} ao registrar evento.`);
        return;
      }

      setCreatedLink(j.link ?? "ok");
      router.refresh();
    } catch {
      setError("Falha de conexão ao registrar evento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-event-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="kb-card-enter flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-[26px] border border-line-strong bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="kicker">Google Agenda</span>
            <h2 id="new-event-modal-title" className="m-0 font-display text-xl font-bold text-ink">
              Novo evento na agenda
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fechar"
            className="spring-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-bg text-mute hover:text-ink"
          >
            ✕
          </button>
        </div>

        {createdLink ? (
          <div className="flex flex-col gap-4 py-2">
            <div className="chip-green rounded-2xl px-4 py-3 text-sm font-semibold">
              ✓ {frequency === "none" ? "Evento registrado" : "Agenda recorrente registrada"} na sua Google Agenda!
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {createdLink.startsWith("http") && (
                <a
                  href={createdLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn spring-btn min-h-10 px-4 text-xs no-underline"
                >
                  Abrir no Google Agenda ↗
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setTitle("");
                  setCreatedLink(null);
                  setTimeout(() => titleRef.current?.focus(), 20);
                }}
                className="btn spring-btn min-h-10 px-4 text-xs"
              >
                + Criar outro
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn btn-primary spring-btn min-h-10 px-5 text-xs"
              >
                Concluir
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-3.5">
            {error && (
              <div role="alert" className="chip-red rounded-xl px-3.5 py-2.5 text-xs font-medium">
                {error}
              </div>
            )}

            <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
              Título do evento
              <input
                ref={titleRef}
                type="text"
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Terapia, Reunião semanal KES, Academia..."
                className="min-h-11 rounded-xl border border-line-strong bg-bg px-3.5 text-sm font-normal text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>

            <label className="inline-flex w-fit cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => {
                  setAllDay(e.target.checked);
                  if (e.target.checked && endDate < date) setEndDate(date);
                }}
                className="h-4 w-4 accent-primary"
              />
              Evento de dia inteiro
            </label>

            {allDay ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                  Data de início
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setByDays([weekdayCodeForDate(e.target.value)]);
                      if (endDate < e.target.value) setEndDate(e.target.value);
                    }}
                    className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-sm font-normal text-ink"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                  Data de término
                  <input
                    type="date"
                    required
                    min={date}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-sm font-normal text-ink"
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Data
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        setByDays([weekdayCodeForDate(e.target.value)]);
                      }}
                      className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-sm font-normal text-ink"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Horário de início
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-sm font-normal text-ink"
                    />
                  </label>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-ink">Duração</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { min: 15, label: "15 min" },
                      { min: 30, label: "30 min" },
                      { min: 45, label: "45 min" },
                      { min: 60, label: "1 hora" },
                      { min: 90, label: "1h30" },
                      { min: 120, label: "2 horas" },
                    ].map((opt) => (
                      <button
                        key={opt.min}
                        type="button"
                        onClick={() => setDurationMin(opt.min)}
                        className={`spring-btn cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          durationMin === opt.min
                            ? "border-primary bg-primary-soft text-primary-ink"
                            : "border-line bg-bg text-mute hover:text-ink"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Recorrência / Repetição */}
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-bg/70 p-3.5">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                Repetição (agenda recorrente)
                <select
                  value={frequency}
                  onChange={(e) => {
                    const next = e.target.value as RecurrenceFrequency;
                    setFrequency(next);
                    if ((next === "weekly" || next === "biweekly") && byDays.length === 0) {
                      setByDays([weekdayCodeForDate(date)]);
                    }
                  }}
                  className="min-h-10 rounded-xl border border-line-strong bg-card px-3 text-sm font-normal text-ink"
                >
                  <option value="none">Não repetir (evento único)</option>
                  <option value="daily">Todos os dias</option>
                  <option value="weekdays">Dias úteis (Seg a Sex)</option>
                  <option value="weekly">Toda semana (ex.: Terapia)</option>
                  <option value="biweekly">A cada 2 semanas (quinzenal)</option>
                  <option value="monthly">Todo mês</option>
                  <option value="yearly">Todo ano</option>
                </select>
              </label>

              {(frequency === "weekly" || frequency === "biweekly") && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold text-mute">Repetir nos dias:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAYS.map((wd) => {
                      const active = byDays.includes(wd.code);
                      return (
                        <button
                          key={wd.code}
                          type="button"
                          onClick={() => toggleDay(wd.code)}
                          aria-pressed={active}
                          className={`spring-btn cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            active
                              ? "border-primary bg-primary text-white"
                              : "border-line bg-card text-mute hover:text-ink"
                          }`}
                        >
                          {wd.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {frequency !== "none" && (
                <div className="flex flex-col gap-2 border-t border-line/70 pt-2.5">
                  <span className="text-[11px] font-semibold text-mute">Término da repetição:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "never", label: "Sem data fim" },
                      { id: "until", label: "Até uma data" },
                      { id: "count", label: "Nº de sessões" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setEndMode(m.id as RecurrenceEndMode)}
                        className={`spring-btn cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          endMode === m.id
                            ? "border-primary bg-primary-soft text-primary-ink"
                            : "border-line bg-card text-mute hover:text-ink"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {endMode === "until" && (
                    <input
                      type="date"
                      required
                      min={date}
                      value={untilDate}
                      onChange={(e) => setUntilDate(e.target.value)}
                      aria-label="Data limite da repetição"
                      className="min-h-10 rounded-xl border border-line-strong bg-card px-3 text-sm text-ink"
                    />
                  )}

                  {endMode === "count" && (
                    <label className="flex items-center gap-2 text-xs text-mute">
                      <span>Repetir por</span>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={count}
                        onChange={(e) => setCount(Math.max(1, Math.min(365, Number(e.target.value) || 1)))}
                        className="min-h-9 w-20 rounded-xl border border-line-strong bg-card px-2.5 text-center text-sm font-semibold text-ink tabular-nums"
                      />
                      <span>ocorrências</span>
                    </label>
                  )}
                </div>
              )}
            </div>

            {calendars.length > 1 && (
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                Agenda
                <select
                  value={calendarId}
                  onChange={(e) => setCalendarId(e.target.value)}
                  className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-sm font-normal text-ink"
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.primary ? "(Principal)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                Local ou link <span className="font-normal text-mute">(opcional)</span>
                <input
                  type="text"
                  maxLength={300}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex: Google Meet, Consultório..."
                  className="min-h-10 rounded-xl border border-line-strong bg-bg px-3 text-sm font-normal text-ink"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                Convidados <span className="font-normal text-mute">(e-mails)</span>
                <input
                  type="text"
                  value={attendeesRaw}
                  onChange={(e) => setAttendeesRaw(e.target.value)}
                  placeholder="ex: pessoa@empresa.com"
                  className="min-h-10 rounded-xl border border-line-strong bg-bg px-3 text-sm font-normal text-ink"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
              Descrição / Pauta <span className="font-normal text-mute">(opcional)</span>
              <textarea
                rows={2}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detalhes, pauta ou links úteis..."
                className="rounded-xl border border-line-strong bg-bg px-3 py-2 text-sm font-normal text-ink"
              />
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn spring-btn min-h-10 px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim() || (frequency !== "none" && endMode === "until" && !untilDate)}
                className="btn btn-primary spring-btn min-h-10 px-5 text-xs disabled:opacity-60"
              >
                {saving ? "Salvando…" : frequency === "none" ? "Registrar na Agenda" : "Criar agenda recorrente"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
