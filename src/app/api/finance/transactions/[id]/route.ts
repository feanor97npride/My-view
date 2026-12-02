import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getCurrentUserAccess } from "@/lib/access";
import { deleteFinanceTransaction, updateFinanceTransaction, type UpdateTransactionPatch } from "@/lib/finance";
import { parseCurrencyToCents, PAYMENT_METHODS, type PaymentMethod } from "@/lib/finance-model";

const VALID_METHODS = new Set<string>(PAYMENT_METHODS.map((p) => p.id));

async function requireFinanceUser(): Promise<{ email: string } | NextResponse> {
  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }
  const access = await getCurrentUserAccess();
  if (!access.active || !access.allowedModules.includes("/financeiro")) {
    return NextResponse.json({ error: "Sem permissão para o módulo Financeiro" }, { status: 403 });
  }
  return { email };
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireFinanceUser();
  if (guard instanceof NextResponse) return guard;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  let body: {
    type?: string;
    scope?: string;
    title?: string;
    amount?: string | number;
    amountCents?: number;
    category?: string;
    date?: string;
    status?: string;
    paymentMethod?: string;
    isRecurring?: boolean;
    notes?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const patch: UpdateTransactionPatch = {};
  if (body.type === "income" || body.type === "expense") patch.type = body.type;
  if (body.scope === "pf" || body.scope === "pj") patch.scope = body.scope;
  if (typeof body.isRecurring === "boolean") patch.isRecurring = body.isRecurring;
  if (typeof body.title === "string") {
    const clean = body.title.trim().slice(0, 120);
    if (!clean) return NextResponse.json({ error: "Descrição não pode ficar vazia." }, { status: 400 });
    patch.title = clean;
  }
  if (body.amountCents !== undefined || body.amount !== undefined) {
    const cents =
      typeof body.amountCents === "number" && Number.isFinite(body.amountCents) && body.amountCents > 0
        ? Math.round(body.amountCents)
        : parseCurrencyToCents(body.amount ?? "");
    if (!cents) return NextResponse.json({ error: "Valor inválido." }, { status: 400 });
    patch.amountCents = cents;
  }
  if (typeof body.category === "string" && body.category.trim()) {
    patch.category = body.category.trim().slice(0, 40);
  }
  if (typeof body.date === "string") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date.trim())) {
      return NextResponse.json({ error: "Data inválida." }, { status: 400 });
    }
    patch.date = body.date.trim();
  }
  if (body.status === "paid" || body.status === "pending") patch.status = body.status;
  if (typeof body.paymentMethod === "string" && VALID_METHODS.has(body.paymentMethod)) {
    patch.paymentMethod = body.paymentMethod as PaymentMethod;
  }
  if (typeof body.notes === "string") patch.notes = body.notes.trim().slice(0, 400);

  try {
    const updated = await updateFinanceTransaction(guard.email, id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Lançamento não encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, transaction: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao atualizar lançamento" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireFinanceUser();
  if (guard instanceof NextResponse) return guard;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const { searchParams } = new URL(req.url);
  const deleteFuture = searchParams.get("series") === "future";

  try {
    const result = await deleteFinanceTransaction(guard.email, id, deleteFuture);
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Lançamento não encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, deletedCount: result.deletedCount, deletedIds: result.deletedIds });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao excluir lançamento" },
      { status: 500 },
    );
  }
}
