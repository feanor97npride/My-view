import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";
import { createDriveDoc, listDriveFiles, type DriveTypeFilter } from "@/lib/drive";

const VALID_TYPES = new Set<DriveTypeFilter>(["all", "doc", "sheet", "slide", "pdf", "folder"]);

export async function GET(req: Request) {
  const denied = await denyApi("drive");
  if (denied) return denied;
  const session = await auth();
  const token = session?.accessToken;
  if (!token || session?.error === "RefreshAccessTokenError") {
    return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  }

  const url = new URL(req.url);
  const query = (url.searchParams.get("q") ?? "").slice(0, 200);
  const rawType = (url.searchParams.get("type") ?? "all") as DriveTypeFilter;
  const type = VALID_TYPES.has(rawType) ? rawType : "all";
  const starredOnly = url.searchParams.get("starred") === "1";

  try {
    const files = await listDriveFiles(token, { query, type, starredOnly, pageSize: 40 });
    return NextResponse.json({ files });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao consultar Google Drive.";
    if (msg === "DRIVE_SCOPE_MISSING") {
      return NextResponse.json({ error: "DRIVE_SCOPE_MISSING", scopeMissing: true }, { status: 403 });
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const denied = await denyApi("drive");
  if (denied) return denied;
  const session = await auth();
  const token = session?.accessToken;
  if (!token || session?.error === "RefreshAccessTokenError") {
    return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  }

  let body: { title?: unknown; content?: unknown };
  try {
    body = (await req.json()) as { title?: unknown; content?: unknown };
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
  const content = typeof body.content === "string" ? body.content.slice(0, 50_000) : "";
  if (!title) {
    return NextResponse.json({ error: "Informe o título do documento." }, { status: 400 });
  }

  try {
    const doc = await createDriveDoc(token, { title, content });
    return NextResponse.json({ ok: true, ...doc });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao criar documento no Drive.";
    if (msg === "DRIVE_SCOPE_MISSING") {
      return NextResponse.json({ error: "DRIVE_SCOPE_MISSING", scopeMissing: true }, { status: 403 });
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
