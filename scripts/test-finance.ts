import assert from "node:assert/strict";
import {
  addMonthsToDate,
  buildCsvExport,
  buildMonthlyTrend,
  formatCurrencyBRL,
  currentMonthKey,
  parseCurrencyToCents,
  shiftMonthKey,
  summarizeMonth,
  type FinanceTransaction,
} from "../src/lib/finance-model.ts";

// Currency parsing (pt-BR & en-US formats)
assert.equal(parseCurrencyToCents("1.250,50"), 125050);
assert.equal(parseCurrencyToCents("R$ 89,90"), 8990);
assert.equal(parseCurrencyToCents("45"), 4500);
assert.equal(parseCurrencyToCents("1250.50"), 125050);
assert.equal(parseCurrencyToCents("1,250.50"), 125050);
// pt-BR thousands separator without cents
assert.equal(parseCurrencyToCents("1.250"), 125000);
assert.equal(parseCurrencyToCents("R$ 3.500"), 350000);
assert.equal(parseCurrencyToCents("250.000"), 25000000);
assert.equal(parseCurrencyToCents("1.000.000"), 100000000);
assert.equal(parseCurrencyToCents("12.50"), 1250);
assert.equal(parseCurrencyToCents("12.5"), 1250);
assert.equal(parseCurrencyToCents("0.125"), 13);
assert.equal(parseCurrencyToCents(1.25), 125);
assert.equal(parseCurrencyToCents("0"), null);
assert.equal(parseCurrencyToCents("-50"), null);
assert.equal(parseCurrencyToCents("abc"), null);

// Currency formatting
assert.ok(formatCurrencyBRL(125050).includes("1.250,50"));
assert.ok(formatCurrencyBRL(-5000).includes("50,00"));

// Month shifting & date addition (including month-end clamping)
assert.equal(shiftMonthKey("2026-01", -1), "2025-12");
assert.equal(shiftMonthKey("2026-12", 1), "2027-01");
assert.equal(addMonthsToDate("2026-01-31", 1), "2026-02-28");
assert.equal(addMonthsToDate("2026-01-15", 3), "2026-04-15");

// Monthly summary, PJ/PF breakdown & recurring expenses
const sample: FinanceTransaction[] = [
  {
    id: "1",
    type: "income",
    scope: "pf",
    title: "Salário PF",
    amountCents: 600000,
    category: "salario",
    date: "2026-12-01",
    status: "paid",
    paymentMethod: "transferencia",
    isRecurring: true,
    recurrenceGroupId: "grp-sal",
    notes: "",
    createdAt: "2026-12-01T10:00:00Z",
  },
  {
    id: "1b",
    type: "income",
    scope: "pj",
    title: "Consultoria MVA (NF 102)",
    amountCents: 400000,
    category: "freelance",
    date: "2026-12-03",
    status: "pending",
    paymentMethod: "pix",
    isRecurring: false,
    recurrenceGroupId: null,
    notes: "Cliente X",
    createdAt: "2026-12-03T10:00:00Z",
  },
  {
    id: "2",
    type: "expense",
    scope: "pf",
    title: "Aluguel",
    amountCents: 250000,
    category: "moradia",
    date: "2026-12-05",
    status: "paid",
    paymentMethod: "pix",
    isRecurring: true,
    recurrenceGroupId: "grp-aluguel",
    notes: "",
    createdAt: "2026-12-05T10:00:00Z",
  },
  {
    id: "3",
    type: "expense",
    scope: "pf",
    title: "Mercado",
    amountCents: 50000,
    category: "alimentacao",
    date: "2026-12-06",
    status: "pending",
    paymentMethod: "credito",
    isRecurring: false,
    recurrenceGroupId: null,
    notes: "Cartão",
    createdAt: "2026-12-06T10:00:00Z",
  },
  {
    id: "4",
    type: "expense",
    scope: "pj",
    title: "Servidor Mês Anterior",
    amountCents: 100000,
    category: "contas",
    date: "2026-11-15",
    status: "paid",
    paymentMethod: "pix",
    isRecurring: true,
    recurrenceGroupId: "grp-srv",
    notes: "",
    createdAt: "2026-11-15T10:00:00Z",
  },
];

const sum = summarizeMonth(sample, "2026-12");
assert.equal(sum.incomeCents, 1000000);
assert.equal(sum.incomePfCents, 600000);
assert.equal(sum.incomePjCents, 400000);
assert.equal(sum.paidIncomePfCents, 600000);
assert.equal(sum.pendingIncomePfCents, 0);
assert.equal(sum.paidIncomePjCents, 0);
assert.equal(sum.pendingIncomePjCents, 400000);
assert.equal(sum.expenseCents, 300000);
assert.equal(sum.recurringExpenseCents, 250000);
assert.equal(sum.balanceCents, 700000);
assert.equal(sum.paidExpenseCents, 250000);
assert.equal(sum.pendingExpenseCents, 50000);
assert.equal(sum.savingsRate, 70);
assert.equal(sum.expenseByCategory.length, 2);
assert.equal(sum.expenseByCategory[0].category, "moradia");
assert.equal(sum.expenseByCategory[0].percent, 83);

// 6-month trend
const trend = buildMonthlyTrend(sample, "2026-12", 6);
assert.equal(trend.length, 6);
assert.equal(trend[4].monthKey, "2026-11");
assert.equal(trend[4].expenseCents, 100000);
assert.equal(trend[5].monthKey, "2026-12");
assert.equal(trend[5].incomeCents, 1000000);
assert.equal(trend[5].expenseCents, 300000);

// CSV export includes Perfil (PF/PJ) and Recorrente
const csv = buildCsvExport(sample.slice(0, 3));
assert.ok(csv.startsWith("\uFEFFData;Tipo;Perfil;Recorrente;Descrição;"));
assert.ok(csv.includes(";PF;Sim;Salário PF;"));
assert.ok(csv.includes(";PJ;Não;Consultoria MVA (NF 102);"));
assert.ok(csv.includes("-2500,00"));

// The month follows Brasília, not the server clock: 31 Dec 23:00 there is already January in UTC
assert.equal(currentMonthKey(new Date("2027-01-01T02:00:00Z")), "2026-12");
assert.equal(currentMonthKey(new Date("2027-01-01T03:00:00Z")), "2027-01");
assert.equal(currentMonthKey(new Date("2027-01-01T02:00:00Z"), "UTC"), "2027-01");

console.log("finance: ok");
