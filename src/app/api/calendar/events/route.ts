import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";
import { buildRecurrenceRule, createCalendarEvent, listCalendars, primaryTz, type RecurrenceInput } from "@/lib/calendar";

function nextDayStr(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
}

export async function GET() {
  const denied = await denyApi("agenda");
  if (denied) return denied;
  const session = await auth();
  const token = session?.accessToken;
  if (!token) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  try {
    const [calendars, tz] = await Promise.all([
      listCalendars(token).catch(() => []),
      primaryTz(token).catch(() => "America/Sao_Paulo"),
    ]);
    return NextResponse.json({ calendars, tz });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao carregar agendas." },
      { status: 500 },
    );
  }
}

type CreateBody = {
  title?: string;
  description?: string;
  location?: string;
  allDay?: boolean;
  date?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD inclusive (optional for multi-day)
  startIso?: string;
  endIso?: string;
  attendees?: string[];
  recurrence?: RecurrenceInput;
  calendarId?: string;
};

export async function POST(req: Request) {
  const denied = await denyApi("agenda");
  if (denied) return denied;
  const session = await auth();
  const token = session?.accessToken;
  if (!token) {
    return NextResponse.json({ error: "Sessão expirada. Faça login novamente." }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as CreateBody | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const title = String(body.title ?? "").trim().slice(0, 200);
  if (!title) {
    return NextResponse.json({ error: "Informe o título do evento." }, { status: 400 });
  }

  const description = String(body.description ?? "").trim().slice(0, 2000);
  const location = String(body.location ?? "").trim().slice(0, 300);
  const calendarId = typeof body.calendarId === "string" && body.calendarId.trim() ? body.calendarId.trim() : "primary";
  const attendees = Array.isArray(body.attendees)
    ? body.attendees
        .map((a) => String(a).trim().toLowerCase())
        .filter((a) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a))
        .slice(0, 20)
    : [];

  try {
    const tz = await primaryTz(token).catch(() => "America/Sao_Paulo");
    const recurrence = buildRecurrenceRule(body.recurrence, Boolean(body.allDay));

    if (body.allDay) {
      const date = String(body.date ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return NextResponse.json({ error: "Informe uma data válida." }, { status: 400 });
      }
      const rawEnd = typeof body.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.endDate) && body.endDate >= date
        ? body.endDate
        : date;
      const exclusiveEnd = nextDayStr(rawEnd);
      const created = await createCalendarEvent(token, {
        title,
        description,
        location,
        allDay: true,
        startDate: date,
        endDate: exclusiveEnd,
        attendees,
        recurrence,
        calendarId,
      });
      return NextResponse.json({ ok: true, id: created.id, link: created.link });
    }

    const startIso = String(body.startIso ?? "").trim();
    const endIso = String(body.endIso ?? "").trim();
    const startMs = Date.parse(startIso);
    const endMs = Date.parse(endIso);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      return NextResponse.json({ error: "Informe data e horário de início/fim válidos." }, { status: 400 });
    }

    const created = await createCalendarEvent(token, {
      title,
      description,
      location,
      allDay: false,
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(endMs).toISOString(),
      timeZone: tz,
      attendees,
      recurrence,
      calendarId,
    });
    return NextResponse.json({ ok: true, id: created.id, link: created.link });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao criar evento no Google Agenda.";
    if (/403|insufficient|scope/i.test(msg)) {
      return NextResponse.json(
        { error: "Sua conta Google precisa de permissão de escrita na Agenda. Saia e entre novamente para autorizar." },
        { status: 403 },
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
