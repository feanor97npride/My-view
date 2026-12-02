import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getCurrentUserAccess } from "@/lib/access";
import { createFinanceTransactions, loadFinanceWindow } from "@/lib/finance";
import {
  currentMonthKey,
  parseCurrencyToCents,
  PAYMENT_METHODS,
  type FinanceScope,
  type FinanceStatus,
  type FinanceType,
  type PaymentMethod,
} from "@/lib/finance-model";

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

export async function GET(req: Request) {
  const guard = await requireFinanceUser();
  if (guard instanceof NextResponse) return guard;

  const { searchParams } = new URL(req.url);
  const rawMonth = (searchParams.get("month") ?? "").trim();
  const monthKey = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : currentMonthKey();

  try {
    const data = await loadFinanceWindow(guard.email, monthKey);
    return NextResponse.json({
      month: monthKey,
      budgetCents: data.budgetCents,
      transactions: data.transactions,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao carregar lançamentos" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const guard = await requireFinanceUser();
  if (guard instanceof NextResponse) return guard;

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
    repeatMonths?: number;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const type: FinanceType = body.type === "income" ? "income" : "expense";
  const scope: FinanceScope = body.scope === "pj" ? "pj" : "pf";
  const isRecurring = Boolean(body.isRecurring);
  const title = (body.title ?? "").trim().slice(0, 120);
  if (!title) {
    return NextResponse.json({ error: "Informe uma descrição para o lançamento." }, { status: 400 });
  }

  const amountCents =
    typeof body.amountCents === "number" && Number.isFinite(body.amountCents) && body.amountCents > 0
      ? Math.round(body.amountCents)
      : parseCurrencyToCents(body.amount ?? "");
  if (!amountCents) {
    return NextResponse.json({ error: "Informe um valor válido maior que zero." }, { status: 400 });
  }

  const date = (body.date ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Data inválida (use AAAA-MM-DD)." }, { status: 400 });
  }

  const category = (body.category ?? "").trim().slice(0, 40) || (type === "income" ? "outros_receita" : "outros_despesa");
  const status: FinanceStatus = body.status === "pending" ? "pending" : "paid";
  const paymentMethod: PaymentMethod =
    body.paymentMethod && VALID_METHODS.has(body.paymentMethod) ? (body.paymentMethod as PaymentMethod) : "pix";
  const notes = (body.notes ?? "").trim().slice(0, 400);
  const defaultMonths = isRecurring ? 12 : 1;
  const repeatMonths =
    typeof body.repeatMonths === "number" && Number.isFinite(body.repeatMonths)
      ? Math.min(24, Math.max(1, Math.round(body.repeatMonths)))
      : defaultMonths;

  try {
    const created = await createFinanceTransactions(guard.email, {
      type,
      scope,
      title,
      amountCents,
      category,
      date,
      status,
      paymentMethod,
      isRecurring,
      notes,
      repeatMonths,
    });
    return NextResponse.json({ ok: true, created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao salvar lançamento" },
      { status: 500 },
    );
  }
}
