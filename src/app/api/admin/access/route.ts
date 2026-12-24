import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  MASTER_ADMIN_EMAIL,
  readAccessConfig,
  getCurrentUserAccess,
  listKnownEmails,
  normalizeEmail,
  sanitizeModules,
  saveAccessConfig,
} from "@/lib/access";

type Payload =
  | {
      action: "upsertUser";
      email: string;
      role: "admin" | "user";
      active: boolean;
      modules: string[];
      note?: string;
    }
  | { action: "deleteUser"; email: string }
  | { action: "setDefaults"; defaultModules: string[] };

const configUnavailable = () =>
  NextResponse.json(
    { error: "Não foi possível ler as regras de acesso agora. Nada foi alterado; tente novamente." },
    { status: 503 },
  );

export async function GET() {
  const session = await auth();
  if (!session?.user?.email || session?.error === "RefreshAccessTokenError") {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const access = await getCurrentUserAccess();
  if (!access.isAdmin) {
    return NextResponse.json({ error: "Acesso restrito a administradores." }, { status: 403 });
  }
  const [config, knownEmails] = await Promise.all([readAccessConfig().catch(() => null), listKnownEmails()]);
  if (!config) return configUnavailable();
  return NextResponse.json({ ok: true, config, knownEmails, masterAdmin: MASTER_ADMIN_EMAIL });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email || session?.error === "RefreshAccessTokenError") {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const access = await getCurrentUserAccess();
  if (!access.isAdmin) {
    return NextResponse.json({ error: "Acesso restrito a administradores." }, { status: 403 });
  }

  let body: Payload;
  try {
    body = (await req.json()) as Payload;
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }

  // Never save on top of defaults: that would erase every user's rules.
  const current = await readAccessConfig().catch(() => null);
  if (!current) return configUnavailable();

  if (body.action === "setDefaults") {
    const saved = await saveAccessConfig({
      ...current,
      defaultModules: sanitizeModules(body.defaultModules),
    });
    return NextResponse.json({ ok: true, config: saved });
  }

  if (body.action === "upsertUser") {
    const email = normalizeEmail(body.email);
    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
    }
    if (email === MASTER_ADMIN_EMAIL) {
      return NextResponse.json(
        { error: "O usuário Admin Master (marcos97.lotr@gmail.com) possui acesso total permanente e não pode ser restringido." },
        { status: 400 },
      );
    }
    const role: "admin" | "user" = body.role === "admin" ? "admin" : "user";
    const active = Boolean(body.active);
    const modules = sanitizeModules(body.modules);
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 140) : undefined;

    const nextUsers = {
      ...current.users,
      [email]: {
        email,
        role,
        active,
        modules,
        ...(note ? { note } : {}),
        updatedAt: new Date().toISOString(),
      },
    };
    const saved = await saveAccessConfig({ ...current, users: nextUsers });
    return NextResponse.json({ ok: true, config: saved });
  }

  if (body.action === "deleteUser") {
    const email = normalizeEmail(body.email);
    if (email === MASTER_ADMIN_EMAIL) {
      return NextResponse.json({ error: "O Admin Master não pode ser removido." }, { status: 400 });
    }
    const nextUsers = { ...current.users };
    delete nextUsers[email];
    const saved = await saveAccessConfig({ ...current, users: nextUsers });
    return NextResponse.json({ ok: true, config: saved });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}
