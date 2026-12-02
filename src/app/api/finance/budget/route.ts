import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getCurrentUserAccess } from "@/lib/access";
import { setMonthlyBudget } from "@/lib/finance";
import { parseCurrencyToCents } from "@/lib/finance-model";

export async function PUT(req: Request) {
  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }
  const access = await getCurrentUserAccess();
  if (!access.active || !access.allowedModules.includes("/financeiro")) {
    return NextResponse.json({ error: "Sem permissão para o módulo Financeiro" }, { status: 403 });
  }

  let body: { budget?: string | number; budgetCents?: number };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  let cents = 0;
  if (typeof body.budgetCents === "number" && Number.isFinite(body.budgetCents) && body.budgetCents >= 0) {
    cents = Math.round(body.budgetCents);
  } else if (body.budget !== undefined && String(body.budget).trim() !== "" && String(body.budget).trim() !== "0") {
    const parsed = parseCurrencyToCents(body.budget);
    if (parsed === null) {
      return NextResponse.json({ error: "Valor de orçamento inválido." }, { status: 400 });
    }
    cents = parsed;
  }

  try {
    const saved = await setMonthlyBudget(email, cents);
    return NextResponse.json({ ok: true, budgetCents: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao salvar orçamento" },
      { status: 500 },
    );
  }
}
