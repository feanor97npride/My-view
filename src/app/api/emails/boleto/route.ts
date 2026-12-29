import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";
import { readBoletoPdf } from "@/lib/boleto-pdf";
import { getAttachment } from "@/lib/gmail";

const SAFE_ID = /^[A-Za-z0-9_-]{1,200}$/;
const MAX_BYTES = 5 * 1024 * 1024;

// Reads amount and due date from a PDF attachment, here on the server; the file is neither stored nor sent on.
export async function GET(req: Request) {
  const denied = (await denyApi("emails")) ?? (await denyApi("finance"));
  if (denied) return denied;
  const session = await auth();
  const token = session?.accessToken;
  if (!token || session?.error === "RefreshAccessTokenError") {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const messageId = searchParams.get("messageId") ?? "";
  const attachmentId = searchParams.get("attachmentId") ?? "";
  if (!SAFE_ID.test(messageId) || !SAFE_ID.test(attachmentId)) {
    return NextResponse.json({ error: "Parâmetros inválidos" }, { status: 400 });
  }

  try {
    const file = await getAttachment(token, messageId, attachmentId);
    if (file.byteLength > MAX_BYTES) return NextResponse.json({ status: "none" });
    return NextResponse.json(await readBoletoPdf(file));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erro ao buscar anexo" }, { status: 502 });
  }
}
