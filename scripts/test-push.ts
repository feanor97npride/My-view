// Run: npx tsx scripts/test-push.ts
import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { sendBillAlerts } from "../src/lib/bill-alerts";
import { createFinanceTransactions } from "../src/lib/finance";
import { pickBills, type FinanceTransaction } from "../src/lib/finance-model";
import * as push from "../src/lib/push";
import { billsMessage, parseSubscription } from "../src/lib/push-model";
import { ensureCoreSchema } from "../src/lib/schema";
import { startFakeNeon } from "./pg-fake";

const keys = () => {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return { p256dh: ecdh.getPublicKey("base64url"), auth: randomBytes(16).toString("base64url") };
};
const bill = (title: string, date: string, amountCents = 1000) =>
  ({ id: title, type: "expense", status: "pending", title, date, amountCents }) as FinanceTransaction;

async function main() {
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: keys() };
  assert.deepEqual(parseSubscription(sub), sub);
  assert.ok(parseSubscription({ ...sub, endpoint: "https://web.push.apple.com/x" }));
  for (const endpoint of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://fcm.googleapis.com.evil.com/x", "https://fcm.googleapis.com:8443/x", "nada"]) {
    assert.equal(parseSubscription({ ...sub, endpoint }), null, endpoint);
  }
  assert.equal(parseSubscription({ endpoint: sub.endpoint }), null);
  assert.equal(parseSubscription(null), null);

  const today = "2026-12-31";
  assert.equal(billsMessage(pickBills([bill("Longe", "2027-01-02")], today, 1), today), null);
  const msg = billsMessage(pickBills([bill("Luz", "2027-01-01"), bill("Água", today), bill("Aluguel", "2026-12-01")], today, 1), today)!;
  assert.match(msg.title, /^3 contas a pagar · R\$\s30,00$/);
  assert.deepEqual(msg.body.split("\n").map((l) => l.split(" · ")[0]), ["Atrasada: Aluguel", "Hoje: Água", "Amanhã: Luz"]);
  const many = billsMessage(pickBills(Array.from({ length: 6 }, (_, i) => bill(`c${i}`, today)), today, 1), today)!;
  assert.match(many.body, /\ne mais 2$/);

  await startFakeNeon();
  process.env.ALLOWED_EMAILS = "ana@x.com,bia@x.com";
  await ensureCoreSchema(neon(process.env.DATABASE_URL!));

  const target = (name: string) => ({ endpoint: `https://fcm.googleapis.com/${name}`, keys: keys() });
  await push.saveSubscription("ana@x.com", target("ana"));
  await push.saveSubscription("bia@x.com", target("bia")); // nothing to pay
  await push.saveSubscription("fora@x.com", target("fora")); // no longer allowed
  for (const email of ["ana@x.com", "fora@x.com"]) {
    await createFinanceTransactions(email, {
      type: "expense", title: "Internet", amountCents: 9990, category: "contas", date: "2027-01-01", status: "pending", paymentMethod: "boleto",
    });
  }

  const got: string[] = [];
  const send = async (t: { endpoint: string }, m: { body: string }) => {
    got.push(`${t.endpoint.split("/").pop()} ${m.body}`);
    return true;
  };
  // 01:00 UTC is still the day before in Brazil
  const now = new Date("2027-01-01T01:00:00Z");
  assert.deepEqual(await sendBillAlerts(now, send), { sent: 1, failed: 0 });
  assert.equal(got.length, 1);
  assert.match(got[0], /^ana Amanhã: Internet/);
  assert.deepEqual(await sendBillAlerts(now, send), { sent: 0, failed: 0 }); // same day: not twice

  // An account only removes its own devices
  await push.deleteSubscription("bia@x.com", "https://fcm.googleapis.com/ana");
  assert.equal((await push.listSubscriptions("ana@x.com")).length, 1);
  await push.deleteSubscription("ana@x.com", "https://fcm.googleapis.com/ana");
  assert.equal((await push.listSubscriptions("ana@x.com")).length, 0);

  // The oldest devices make room for new ones
  for (let i = 0; i < 12; i++) await push.saveSubscription("ana@x.com", target(`d${i}`));
  assert.equal((await push.listSubscriptions("ana@x.com")).length, 10);

  console.log("push: ok");
}

void main();
