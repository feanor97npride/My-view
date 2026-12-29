import assert from "node:assert/strict";
import { neon } from "@neondatabase/serverless";
import {
  createFinanceTransactions, deleteFinanceTransaction, extendOpenSeries, getFinanceTransaction, listFinanceRange, listOpenBills, loadFinanceWindow,
  updateFinanceTransaction,
} from "../src/lib/finance";
import { queryTransactions } from "../src/lib/finance-model";
import { ensureCoreSchema, ensureFinanceSchema, ensureLinksSchema } from "../src/lib/schema";
import { startFakeNeon } from "./pg-fake";

const ana = "ana@x.com";
const base = {
  type: "expense" as const, title: "Aluguel", amountCents: 200000, category: "moradia",
  date: "2026-01-31", status: "paid" as const, paymentMethod: "pix" as const, isRecurring: true,
};
const now = new Date("2026-06-15T12:00:00Z");

async function main() {
  const { db, state } = await startFakeNeon();
  const count = async (where = "true") =>
    Number((await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM finance_transactions WHERE ${where}`)).rows[0].n);

  // An empty database gets every table, and running the migration again is harmless
  const sql = neon(process.env.DATABASE_URL!);
  for (let i = 0; i < 2; i++) {
    await ensureCoreSchema(sql);
    await ensureLinksSchema(sql);
    await ensureFinanceSchema(sql);
  }

  // A failure in the middle of a series saves nothing
  state.failOn = /2026-05-31/;
  await assert.rejects(createFinanceTransactions(ana, { ...base, repeatMonths: 12 }));
  assert.equal(await count(), 0);
  state.failOn = null;

  // Instalments keep numbering and month-end clamping
  const parts = await createFinanceTransactions(ana, { ...base, title: "Notebook", isRecurring: false, repeatMonths: 3 });
  assert.deepEqual(parts.map((p) => [p.title, p.date, p.status]), [
    ["Notebook (1/3)", "2026-01-31", "paid"], ["Notebook (2/3)", "2026-02-28", "pending"], ["Notebook (3/3)", "2026-03-31", "pending"],
  ]);

  // Fixed length still ends
  await createFinanceTransactions(ana, { ...base, title: "Curso", repeatMonths: 6 });
  await extendOpenSeries(ana, "2027-12", now);
  assert.equal(await count("title = 'Curso'"), 6);

  // Open-ended: 12 months now, the rest on demand, only once even with simultaneous requests
  const rent = await createFinanceTransactions(ana, { ...base, openEnded: true });
  assert.equal(rent.length, 12);
  const lastId = rent[11].id;
  await updateFinanceTransaction(ana, lastId, { amountCents: 220000 });
  await Promise.all([extendOpenSeries(ana, "2027-03", now), extendOpenSeries(ana, "2027-03", now)]);
  assert.equal(await count("title = 'Aluguel'"), 15);
  assert.equal(await count("title = 'Aluguel' AND tx_date = '2027-02-28' AND amount_cents = 220000 AND status = 'pending'"), 1);
  await extendOpenSeries(ana, "2027-03", now);
  assert.equal(await count("title = 'Aluguel'"), 15);

  // A single deleted month does not come back
  const win = await loadFinanceWindow(ana, "2027-03");
  const march = win.transactions.find((t) => t.title === "Aluguel" && t.date === "2027-03-31")!;
  assert.equal((await deleteFinanceTransaction(ana, march.id)).deletedCount, 1);
  await extendOpenSeries(ana, "2027-03", now);
  assert.equal(await count("title = 'Aluguel' AND tx_date = '2027-03-31'"), 0);
  await extendOpenSeries(ana, "2027-04", now);
  assert.equal(await count("title = 'Aluguel' AND tx_date = '2027-04-30'"), 1);

  // Never further than 24 months ahead
  await extendOpenSeries(ana, "2099-01", now);
  assert.equal(await count("title = 'Aluguel' AND tx_date > '2028-06-30'"), 0);

  // Another account can neither delete nor end the series
  assert.equal((await deleteFinanceTransaction("bia@x.com", rent[0].id, true)).deletedCount, 0);

  // "This and future" ends the series for good
  const before = await count("title = 'Aluguel' AND tx_date < '2027-01-01'");
  await deleteFinanceTransaction(ana, lastId, true);
  assert.equal(await count("title = 'Aluguel'"), before - 1);
  await extendOpenSeries(ana, "2028-01", now);
  assert.equal(await count("title = 'Aluguel'"), before - 1);

  // Unmarking the latest entry as recurring also ends it
  const gym = await createFinanceTransactions(ana, { ...base, title: "Academia", openEnded: true });
  await updateFinanceTransaction(ana, gym[11].id, { isRecurring: false });
  await extendOpenSeries(ana, "2027-06", now);
  assert.equal(await count("title = 'Academia'"), 12);

  // Bills and range queries are per account, and open series owe their months there too
  await createFinanceTransactions("caio@x.com", { ...base, title: "Internet", date: "2026-05-10", status: "pending" , openEnded: true });
  await createFinanceTransactions("caio@x.com", { ...base, title: "Pago", date: "2026-06-16", isRecurring: false });
  await createFinanceTransactions("caio@x.com", { ...base, type: "income", title: "A receber", date: "2026-06-16", status: "pending", isRecurring: false });
  const bills = await listOpenBills("caio@x.com", "2026-06-15");
  assert.deepEqual([bills.overdue.map((t) => t.date), bills.upcoming.map((t) => t.date)], [["2026-05-10", "2026-06-10"], []]);
  assert.deepEqual((await listOpenBills("caio@x.com", "2026-07-05")).upcoming.map((t) => t.date), ["2026-07-10"]);
  assert.equal(bills.totalCents, 400000);
  const june = await listFinanceRange("caio@x.com", "2026-06", "2026-06");
  assert.equal(june.length, 3);
  const q = queryTransactions(june, { text: "internet" });
  assert.deepEqual([q.count, q.expenseCents, q.pendingExpenseCents, q.incomeCents], [1, 200000, 200000, 0]);
  assert.equal(queryTransactions(june, { text: "MORADIA" }).count, 3); // category name, any case
  assert.equal(queryTransactions(june, { type: "income" }).incomeCents, 200000);
  assert.equal(queryTransactions(june, { text: "mercado" }).count, 0);

  const one = (await listFinanceRange("caio@x.com", "2026-06", "2026-06"))[0];
  assert.equal((await getFinanceTransaction("caio@x.com", one.id))?.title, one.title);
  assert.equal(await getFinanceTransaction("outra@x.com", one.id), null); // ids do not cross accounts

  console.log("finance-db: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
