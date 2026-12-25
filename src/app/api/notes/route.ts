import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";
import { appendQuickNote, saveQuickNotes } from "@/lib/prefs";

export async function POST(req: Request) {
  const denied = await denyApi("home");
  if (denied) return denied;
  const session = await auth();
  if (!session?.user?.email || session?.error === "RefreshAccessTokenError") {
    return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  }
  let body: { text?: unknown; append?: unknown; base?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }
  if (typeof body.text !== "string") {
    return NextResponse.json({ error: "Texto inválido." }, { status: 400 });
  }
  if (body.append === true) {
    const clean = body.text.trim().slice(0, 2000);
    if (clean) await appendQuickNote(clean);
    return NextResponse.json({ ok: true });
  }
  const text = await saveQuickNotes(body.text, typeof body.base === "string" ? body.base : null);
  return NextResponse.json({ ok: true, text });
}
