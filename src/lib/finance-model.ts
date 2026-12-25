import { DEFAULT_TZ, addDaysKey, dayKey } from "./task-dates";

export type FinanceType = "income" | "expense";
export type FinanceStatus = "paid" | "pending";
export type FinanceScope = "pf" | "pj";
export type PaymentMethod = "pix" | "credito" | "debito" | "dinheiro" | "boleto" | "transferencia";

export type FinanceTransaction = {
  id: string;
  type: FinanceType;
  scope: FinanceScope;
  title: string;
  amountCents: number;
  category: string;
  date: string; // YYYY-MM-DD
  status: FinanceStatus;
  paymentMethod: PaymentMethod;
  isRecurring: boolean;
  recurrenceGroupId: string | null;
  notes: string;
  createdAt: string;
};

export type CategoryMeta = {
  id: string;
  label: string;
  color: string;
  type: FinanceType;
};

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: "moradia", label: "Moradia", color: "#2563EB", type: "expense" },
  { id: "alimentacao", label: "Alimentação", color: "#EA580C", type: "expense" },
  { id: "transporte", label: "Transporte", color: "#0284C7", type: "expense" },
  { id: "saude", label: "Saúde", color: "#16A34A", type: "expense" },
  { id: "lazer", label: "Lazer", color: "#9333EA", type: "expense" },
  { id: "educacao", label: "Educação", color: "#4F46E5", type: "expense" },
  { id: "assinaturas", label: "Assinaturas", color: "#DB2777", type: "expense" },
  { id: "compras", label: "Compras", color: "#D97706", type: "expense" },
  { id: "contas", label: "Contas & Serviços", color: "#0F766E", type: "expense" },
  { id: "investimentos", label: "Investimentos", color: "#059669", type: "expense" },
  { id: "outros_despesa", label: "Outros", color: "#64748B", type: "expense" },
];

export const INCOME_CATEGORIES: CategoryMeta[] = [
  { id: "salario", label: "Salário", color: "#16A34A", type: "income" },
  { id: "freelance", label: "Freelance / Projetos", color: "#2563EB", type: "income" },
  { id: "rendimentos", label: "Rendimentos", color: "#0F766E", type: "income" },
  { id: "vendas", label: "Vendas", color: "#0284C7", type: "income" },
  { id: "reembolso", label: "Reembolso", color: "#D97706", type: "income" },
  { id: "outros_receita", label: "Outros", color: "#64748B", type: "income" },
];

export const ALL_FINANCE_CATEGORIES: CategoryMeta[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: "pix", label: "Pix" },
  { id: "credito", label: "Cartão de Crédito" },
  { id: "debito", label: "Cartão de Débito" },
  { id: "boleto", label: "Boleto" },
  { id: "transferencia", label: "Transferência" },
  { id: "dinheiro", label: "Dinheiro" },
];

export function getCategoryMeta(categoryId: string, type?: FinanceType): CategoryMeta {
  const found = ALL_FINANCE_CATEGORIES.find((c) => c.id === categoryId);
  if (found) return found;
  return {
    id: categoryId || (type === "income" ? "outros_receita" : "outros_despesa"),
    label: categoryId || "Outros",
    color: "#64748B",
    type: type ?? "expense",
  };
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((p) => p.id === method)?.label ?? method;
}

/**
 * Parses flexible BRL / numeric currency input into integer cents (> 0).
 * Accepts formats like "1.250", "1.250,50", "1250.50", "R$ 89,90", "45", "45,5".
 */
export function parseCurrencyToCents(raw: string | number): number | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    return Math.round(raw * 100);
  }
  const cleaned = raw
    .trim()
    .replace(/R\$/gi, "")
    .replace(/\s+/g, "");
  if (!cleaned) return null;

  let normalized = cleaned;
  const hasComma = normalized.includes(",");
  const hasDot = normalized.includes(".");

  if (hasComma && hasDot) {
    // Decide which is the decimal separator by last occurrence
    if (normalized.lastIndexOf(",") > normalized.lastIndexOf(".")) {
      // pt-BR: 1.234,56
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else {
      // en-US: 1,234.56
      normalized = normalized.replace(/,/g, "");
    }
  } else if (hasComma) {
    normalized = normalized.replace(",", ".");
  } else if (hasDot) {
    // Several dots (1.000.000) or one dot before exactly 3 digits (1.250) are pt-BR thousands separators.
    // Cents never have 3 digits, so "12.50" and "0.125" stay decimal.
    const dotCount = (normalized.match(/\./g) ?? []).length;
    if (dotCount > 1 || /^[1-9]\d{0,2}\.\d{3}$/.test(normalized)) {
      normalized = normalized.replace(/\./g, "");
    }
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num) || num <= 0) return null;
  const cents = Math.round(num * 100);
  return cents > 0 && cents <= 100_000_000_00 ? cents : null;
}

export function formatCurrencyBRL(cents: number): string {
  const value = cents / 100;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

// Month containing `now` in `tz`, so server (UTC) and browser always agree.
export function currentMonthKey(now = new Date(), tz = DEFAULT_TZ): string {
  return dayKey(now, tz).slice(0, 7);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return currentMonthKey();
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const d = new Date(Date.UTC(year, month + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function addMonthsToDate(dateStr: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const targetFirst = new Date(Date.UTC(year, month + deltaMonths, 1));
  const lastDayOfMonth = new Date(Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth() + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfMonth);
  return `${targetFirst.getUTCFullYear()}-${String(targetFirst.getUTCMonth() + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const MONTH_SHORT_PT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const idx = Number(match[2]) - 1;
  return `${MONTH_NAMES_PT[idx] ?? match[2]} ${year}`;
}

export function formatMonthShort(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const idx = Number(match[2]) - 1;
  return `${MONTH_SHORT_PT[idx] ?? match[2]}/${match[1].slice(2)}`;
}

export type CategoryBreakdown = {
  category: string;
  label: string;
  color: string;
  totalCents: number;
  count: number;
  percent: number;
};

export type MonthSummary = {
  monthKey: string;
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
  paidIncomeCents: number;
  pendingIncomeCents: number;
  incomePfCents: number;
  incomePjCents: number;
  paidIncomePfCents: number;
  pendingIncomePfCents: number;
  paidIncomePjCents: number;
  pendingIncomePjCents: number;
  expensePfCents: number;
  expensePjCents: number;
  paidExpenseCents: number;
  pendingExpenseCents: number;
  recurringExpenseCents: number;
  savingsRate: number | null;
  transactionCount: number;
  expenseByCategory: CategoryBreakdown[];
};

export function summarizeMonth(transactions: FinanceTransaction[], monthKey: string): MonthSummary {
  const monthTx = transactions.filter((t) => t.date.startsWith(`${monthKey}-`));
  let incomeCents = 0;
  let expenseCents = 0;
  let paidIncomeCents = 0;
  let pendingIncomeCents = 0;
  let incomePfCents = 0;
  let incomePjCents = 0;
  let paidIncomePfCents = 0;
  let pendingIncomePfCents = 0;
  let paidIncomePjCents = 0;
  let pendingIncomePjCents = 0;
  let expensePfCents = 0;
  let expensePjCents = 0;
  let paidExpenseCents = 0;
  let pendingExpenseCents = 0;
  let recurringExpenseCents = 0;

  const catTotals = new Map<string, { totalCents: number; count: number }>();

  for (const t of monthTx) {
    const scope = t.scope === "pj" ? "pj" : "pf";
    if (t.type === "income") {
      incomeCents += t.amountCents;
      if (t.status === "paid") paidIncomeCents += t.amountCents;
      else pendingIncomeCents += t.amountCents;
      if (scope === "pj") {
        incomePjCents += t.amountCents;
        if (t.status === "paid") paidIncomePjCents += t.amountCents;
        else pendingIncomePjCents += t.amountCents;
      } else {
        incomePfCents += t.amountCents;
        if (t.status === "paid") paidIncomePfCents += t.amountCents;
        else pendingIncomePfCents += t.amountCents;
      }
    } else {
      expenseCents += t.amountCents;
      if (scope === "pj") expensePjCents += t.amountCents;
      else expensePfCents += t.amountCents;
      if (t.status === "paid") paidExpenseCents += t.amountCents;
      else pendingExpenseCents += t.amountCents;
      if (t.isRecurring) recurringExpenseCents += t.amountCents;
      const cur = catTotals.get(t.category) ?? { totalCents: 0, count: 0 };
      cur.totalCents += t.amountCents;
      cur.count += 1;
      catTotals.set(t.category, cur);
    }
  }

  const balanceCents = incomeCents - expenseCents;
  const savingsRate = incomeCents > 0 ? Math.round((balanceCents / incomeCents) * 100) : null;

  const expenseByCategory: CategoryBreakdown[] = Array.from(catTotals.entries())
    .map(([category, info]) => {
      const meta = getCategoryMeta(category, "expense");
      return {
        category,
        label: meta.label,
        color: meta.color,
        totalCents: info.totalCents,
        count: info.count,
        percent: expenseCents > 0 ? Math.round((info.totalCents / expenseCents) * 100) : 0,
      };
    })
    .sort((a, b) => b.totalCents - a.totalCents);

  return {
    monthKey,
    incomeCents,
    expenseCents,
    balanceCents,
    paidIncomeCents,
    pendingIncomeCents,
    incomePfCents,
    incomePjCents,
    paidIncomePfCents,
    pendingIncomePfCents,
    paidIncomePjCents,
    pendingIncomePjCents,
    expensePfCents,
    expensePjCents,
    paidExpenseCents,
    pendingExpenseCents,
    recurringExpenseCents,
    savingsRate,
    transactionCount: monthTx.length,
    expenseByCategory,
  };
}

export type MonthlyTrendPoint = {
  monthKey: string;
  label: string;
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
};

export function buildMonthlyTrend(
  transactions: FinanceTransaction[],
  referenceMonth: string,
  monthsCount = 6,
): MonthlyTrendPoint[] {
  const points: MonthlyTrendPoint[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const mk = shiftMonthKey(referenceMonth, -i);
    let incomeCents = 0;
    let expenseCents = 0;
    for (const t of transactions) {
      if (!t.date.startsWith(`${mk}-`)) continue;
      if (t.type === "income") incomeCents += t.amountCents;
      else expenseCents += t.amountCents;
    }
    points.push({
      monthKey: mk,
      label: formatMonthShort(mk),
      incomeCents,
      expenseCents,
      balanceCents: incomeCents - expenseCents,
    });
  }
  return points;
}

function escapeCsvCell(value: string): string {
  if (/[",;\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildCsvExport(transactions: FinanceTransaction[]): string {
  const header = [
    "Data",
    "Tipo",
    "Perfil",
    "Recorrente",
    "Descrição",
    "Categoria",
    "Forma de Pagamento",
    "Status",
    "Valor (R$)",
    "Observações",
  ];
  const lines = [header.join(";")];
  for (const t of transactions) {
    const sign = t.type === "expense" ? -1 : 1;
    const amount = ((t.amountCents * sign) / 100).toFixed(2).replace(".", ",");
    const row = [
      t.date,
      t.type === "income" ? "Receita" : "Despesa",
      t.scope === "pj" ? "PJ" : "PF",
      t.isRecurring ? "Sim" : "Não",
      t.title,
      getCategoryMeta(t.category, t.type).label,
      getPaymentMethodLabel(t.paymentMethod),
      t.status === "paid" ? (t.type === "income" ? "Recebido" : "Pago") : "Pendente",
      amount,
      t.notes,
    ].map(escapeCsvCell);
    lines.push(row.join(";"));
  }
  return "\uFEFF" + lines.join("\n");
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export type FinanceQuery = { type?: FinanceType; category?: string; text?: string };

// Answers "how much did I spend on X?": the matching transactions and their totals.
export function queryTransactions(transactions: FinanceTransaction[], q: FinanceQuery) {
  const terms = plain(q.text ?? "").split(/\s+/).filter(Boolean);
  const found = transactions.filter((t) => {
    if (q.type && t.type !== q.type) return false;
    if (q.category && t.category !== q.category) return false;
    const hay = plain(`${t.title} ${t.notes} ${getCategoryMeta(t.category, t.type).label}`);
    return terms.every((term) => hay.includes(term));
  });
  const sum = (list: FinanceTransaction[]) => list.reduce((s, t) => s + t.amountCents, 0);
  const expenses = found.filter((t) => t.type === "expense");
  const byCategory = [...new Set(expenses.map((t) => t.category))]
    .map((c) => ({ category: getCategoryMeta(c, "expense").label, cents: sum(expenses.filter((t) => t.category === c)) }))
    .sort((a, b) => b.cents - a.cents);
  return {
    count: found.length,
    expenseCents: sum(expenses),
    pendingExpenseCents: sum(expenses.filter((t) => t.status === "pending")),
    incomeCents: sum(found.filter((t) => t.type === "income")),
    byCategory,
    found,
  };
}

export type Bills = { overdue: FinanceTransaction[]; upcoming: FinanceTransaction[]; totalCents: number };

// Expenses still to pay: late ones and those due in the next `days` days, oldest first.
export function pickBills(transactions: FinanceTransaction[], todayKey: string, days = 7): Bills {
  const limit = addDaysKey(todayKey, days);
  const open = transactions
    .filter((t) => t.type === "expense" && t.status === "pending" && t.date <= limit)
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    overdue: open.filter((t) => t.date < todayKey),
    upcoming: open.filter((t) => t.date >= todayKey),
    totalCents: open.reduce((s, t) => s + t.amountCents, 0),
  };
}
