import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";
import {
  CATEGORIES,
  MAX_RULES,
  QUEUE_CATEGORIES,
  normalizeRule,
  slugifyCategory,
  type QueueCategory,
} from "@/lib/email-rules";
import { getCustomCategories, getEmailRules, setCustomCategories, setEmailRules } from "@/lib/prefs";

const VALID_CHIPS = new Set([
  "chip-violet",
  "chip-green",
  "chip-blue",
  "chip-amber",
  "chip-pink",
  "chip-teal",
  "chip-red",
  "chip-slate",
]);

type Payload =
  | { action: "add"; label: string; chip?: string; queue?: string; match?: string }
  | { action: "delete"; id: string };

export async function POST(req: Request) {
  const denied = await denyApi("emailCategories");
  if (denied) return denied;
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as Payload | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const current = await getCustomCategories();

  if (body.action === "add") {
    const label = String(body.label ?? "").trim().slice(0, 40);
    const id = slugifyCategory(label);
    if (!label || id.length < 2) {
      return NextResponse.json({ error: "Informe um nome com pelo menos 2 caracteres." }, { status: 400 });
    }
    if ((CATEGORIES as readonly string[]).includes(id) || id === "aguardando") {
      return NextResponse.json({ error: "Já existe uma categoria padrão com esse nome." }, { status: 400 });
    }
    if (current.length >= 25 && !current.some((c) => c.id === id)) {
      return NextResponse.json({ error: "Limite máximo de 25 categorias personalizadas atingido." }, { status: 400 });
    }

    const chip = VALID_CHIPS.has(String(body.chip ?? "")) ? String(body.chip) : "chip-violet";
    const queue: QueueCategory = (QUEUE_CATEGORIES as readonly string[]).includes(String(body.queue ?? ""))
      ? (body.queue as QueueCategory)
      : "trabalho";

    const next = [...current.filter((c) => c.id !== id), { id, label, queue, chip }];
    await setCustomCategories(next);

    let ruleAdded = false;
    const rawMatch = String(body.match ?? "").trim();
    if (rawMatch) {
      const rule = normalizeRule({ match: rawMatch, category: id }, next.map((c) => c.id));
      if (!rule) {
        return NextResponse.json(
          {
            ok: true,
            categories: next,
            createdId: id,
            ruleAdded: false,
            warning: "Categoria criada, mas o domínio/remetente informado não é válido (use ex: empresa.com ou pessoa@empresa.com).",
          },
        );
      }
      const existingRules = await getEmailRules();
      const others = existingRules.filter((r) => r.match !== rule.match);
      if (others.length < MAX_RULES) {
        await setEmailRules([...others, rule]);
        ruleAdded = true;
      }
    }

    return NextResponse.json({ ok: true, categories: next, createdId: id, ruleAdded });
  }

  if (body.action === "delete") {
    const id = String(body.id ?? "").trim().toLowerCase();
    const next = current.filter((c) => c.id !== id);
    await setCustomCategories(next);
    return NextResponse.json({ ok: true, categories: next });
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}
