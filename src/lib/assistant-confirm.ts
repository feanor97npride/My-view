// Shared by the text drawer and the voice mode.
export type PendingView = { id: string; actions: { label: string; details?: string }[] };

const YES = new Set(["sim", "confirmo", "confirma", "confirmar", "sim confirmo", "sim pode", "pode", "pode confirmar", "pode fazer", "ok"]);
const NO = new Set(["nao", "cancela", "cancelar", "cancele", "nao cancela", "nao confirmo", "nao pode", "deixa", "deixa pra la"]);

// Only a short, unmistakable answer decides. Anything else ("sim, mas às 15h") is a new message.
export function decisionFrom(text: string): "yes" | "no" | null {
  const clean = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return YES.has(clean) ? "yes" : NO.has(clean) ? "no" : null;
}

export type DecisionResult = { reply?: string; actions?: string[]; memory?: string[]; error?: string };

export async function sendDecision(id: string, approve: boolean): Promise<DecisionResult> {
  try {
    const res = await fetch("/api/assistant/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, approve }),
    });
    const j = (await res.json().catch(() => ({}))) as DecisionResult;
    return res.ok ? j : { error: j.error ?? `Erro ${res.status}` };
  } catch {
    // The request may have reached the server: do not suggest repeating it blindly.
    return { error: "A conexão caiu. Confira se a ação foi feita antes de pedir de novo." };
  }
}
