import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";
import { generateDailyBriefingWithAI } from "@/lib/gmail";
import { setCachedDailyBriefing } from "@/lib/prefs";
import { aiQuotaError } from "@/lib/rate-limit";

// Only the expected text fields go to the AI, each with a size limit.
function pick<K extends string>(list: unknown, max: number, keys: readonly K[]): Record<K, string>[] {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, max)
    .map((x) => Object.fromEntries(keys.map((k) => [k, String((x as Record<string, unknown> | null)?.[k] ?? "").slice(0, 200)])) as Record<K, string>);
}

export async function POST(req: Request) {
  const denied = await denyApi("home");
  if (denied) return denied;
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  }
  let body: {
    dateKey?: string;
    events?: { time: string; title: string }[];
    tasks?: { bucket: string; title: string }[];
    emails?: { sender: string; subject: string }[];
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }
  const overQuota = await aiQuotaError(session.user.email);
  if (overQuota) return NextResponse.json({ error: overQuota }, { status: 429 });
  try {
    const text = await generateDailyBriefingWithAI({
      events: pick(body.events, 8, ["time", "title"]),
      tasks: pick(body.tasks, 10, ["bucket", "title"]),
      emails: pick(body.emails, 8, ["sender", "subject"]),
    });
    if (typeof body.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)) {
      await setCachedDailyBriefing(body.dateKey, text).catch(() => {});
    }
    return NextResponse.json({ ok: true, text });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao gerar briefing." },
      { status: 502 },
    );
  }
}
