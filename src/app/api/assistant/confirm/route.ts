import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getCurrentUserAccess } from "@/lib/access";
import { canUseTool } from "@/lib/access-policy";
import { denyApi } from "@/lib/api-guard";
import { executeAction } from "@/lib/assistant-actions";
import { claimPending } from "@/lib/assistant-pending";
import { logError } from "@/lib/logger";
import { getAssistantHistory, getAssistantMemory, setAssistantHistory } from "@/lib/prefs";

// The user's decision about what the assistant proposed.
export async function POST(req: Request) {
  const denied = await denyApi();
  if (denied) return denied;
  const session = await auth();
  const token = session?.accessToken;
  const email = session?.user?.email;
  if (!token || !email) {
    return NextResponse.json({ error: "Sessão expirada. Entre novamente no portal." }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { id?: unknown; approve?: unknown } | null;
  if (typeof body?.id !== "string" || typeof body.approve !== "boolean") {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }

  let pending;
  try {
    pending = await claimPending(email, body.id);
  } catch (err) {
    logError("assistant", "Falha ao ler a proposta", err);
    return NextResponse.json({ error: "Não foi possível confirmar agora. Nada foi executado." }, { status: 503 });
  }
  if (!pending) {
    return NextResponse.json({ error: "Esta proposta expirou, já foi usada ou foi trocada por outra. Peça de novo ao assistente." }, { status: 409 });
  }

  const actions: string[] = [];
  const failed: string[] = [];
  if (body.approve) {
    const access = await getCurrentUserAccess(); // permissions may have changed since the proposal
    for (const action of pending.actions) {
      try {
        if (!canUseTool(access, action.tool)) throw new Error("sem permissão nesta conta");
        actions.push(await executeAction(action, token));
      } catch (err) {
        logError("assistant", "Falha ao executar ação confirmada", err, { tool: action.tool });
        failed.push(`${action.label}: ${err instanceof Error ? err.message : "erro ao executar"}`);
      }
    }
  }

  const lines = (title: string, items: string[]) => (items.length ? [`${title}:\n${items.map((i) => `- ${i}`).join("\n")}`] : []);
  const reply = body.approve ? [...lines("Feito", actions), ...lines("Não deu certo", failed)].join("\n\n") : "Certo, não fiz nada.";
  const history = await getAssistantHistory().catch(() => null);
  if (history) {
    await setAssistantHistory([...history, { role: "assistant", content: reply }]).catch(() => {});
  }
  return NextResponse.json({ reply, actions, failed, memory: await getAssistantMemory().catch(() => undefined) });
}
