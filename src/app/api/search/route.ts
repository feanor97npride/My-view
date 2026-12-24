import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";
import { getCurrentUserAccess } from "@/lib/access";
import { readableOwners } from "@/lib/allowed-email";
import { carregarBase } from "@/lib/kb-store";

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export async function GET(req: Request) {
  const denied = await denyApi();
  if (denied) return denied;
  const session = await auth();
  const userEmail = session?.user?.email?.trim().toLowerCase();
  if (!userEmail) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const rawQ = (searchParams.get("q") ?? "").trim();
  if (rawQ.length < 2) {
    return NextResponse.json({ emails: [], kb: [] });
  }

  const access = await getCurrentUserAccess();
  const canEmails = access.allowedModules.includes("/emails");
  const canKb = access.allowedModules.includes("/conhecimento");

  const pattern = `%${rawQ}%`;
  const qNorm = norm(rawQ);

  let emails: { id: string; subject: string; sender: string; category: string }[] = [];
  if (canEmails) {
    try {
      const sql = neon(process.env.DATABASE_URL ?? "");
      const rows = await sql`
        SELECT id, subject, sender, category
        FROM emails
        WHERE user_email = ANY(${readableOwners(userEmail)})
          AND (subject ILIKE ${pattern} OR sender ILIKE ${pattern})
        ORDER BY received_at DESC
        LIMIT 5`;
      emails = rows.map((r) => ({
        id: String(r.id),
        subject: String(r.subject ?? "(sem assunto)"),
        sender: String(r.sender ?? ""),
        category: String(r.category ?? "informativo"),
      }));
    } catch {
      emails = [];
    }
  }

  let kb: { id: string; projeto: string; projetoNome: string; titulo: string; tema: string }[] = [];
  if (canKb) {
    try {
      const { base, erro } = carregarBase();
      if (!erro) {
        const projName = new Map(base.projetos.map((p) => [p.id, p.nome]));
        kb = base.entradas
          .filter((e) =>
            norm([e.titulo, e.aprendizado, e.tema, e.fase, e.contorno, projName.get(e.projeto) ?? ""].join(" ")).includes(qNorm),
          )
          .slice(0, 5)
          .map((e) => ({
            id: e.id,
            projeto: e.projeto,
            projetoNome: projName.get(e.projeto) ?? e.projeto,
            titulo: e.titulo,
            tema: e.tema,
          }));
      }
    } catch {
      kb = [];
    }
  }

  return NextResponse.json({ emails, kb });
}
