import assert from "node:assert/strict";
import { neon } from "@neondatabase/serverless";
import { claimPending, pendingView, readPending, savePending } from "../src/lib/assistant-pending";
import { aiQuotaError, assistantQuotaError, dailyLimit, speechQuotaError, takeClassifyQuota, takeQuota } from "../src/lib/rate-limit";
import { ensureCoreSchema } from "../src/lib/schema";
import { startFakeNeon } from "./pg-fake";

const ana = "ana@x.com";
const action = { tool: "create_clickup_task", input: { title: "X", dueKey: "", description: "" }, label: 'Criar tarefa "X"' };

async function main() {
  const { state } = await startFakeNeon();
  await ensureCoreSchema(neon(process.env.DATABASE_URL!));

  // The browser sees labels, never the raw input
  const p = (await savePending("Ana@X.com", [action]))!;
  assert.deepEqual(pendingView(p), { id: p.id, actions: [{ label: action.label }] });
  assert.equal((await readPending(ana))?.id, p.id);

  // Another account and a wrong id cannot use it; a double click runs it once
  assert.equal(await claimPending("bia@x.com", p.id), null);
  assert.equal(await claimPending(ana, "outro-id"), null);
  const twice = await Promise.all([claimPending(ana, p.id), claimPending(ana, p.id)]);
  assert.equal(twice.filter(Boolean).length, 1);

  // Expired, replaced and discarded proposals do not run
  const old = (await savePending(ana, [action], Date.now() - 16 * 60_000))!;
  assert.equal(await readPending(ana), null);
  assert.equal(await claimPending(ana, old.id), null);
  const first = (await savePending(ana, [action]))!;
  await savePending(ana, [action]);
  assert.equal(await claimPending(ana, first.id), null);
  await savePending(ana, []);
  assert.equal(await readPending(ana), null);

  // Quota: exact even with simultaneous requests, per account, and it renews
  const now = 1_800_000_000_000;
  const many = await Promise.all(Array.from({ length: 8 }, () => takeQuota(ana, "t", 5, 60_000, now)));
  assert.equal(many.filter(Boolean).length, 5);
  assert.equal(await takeQuota("bia@x.com", "t", 5, 60_000, now), true);
  assert.equal(await takeQuota(ana, "t", 5, 60_000, now + 59_000), false);
  assert.equal(await takeQuota(ana, "t", 5, 60_000, now + 60_000), true);

  // E-mail classification has its own daily count, per account
  process.env.CLASSIFY_DAILY_LIMIT = "2";
  assert.deepEqual([await takeClassifyQuota(ana), await takeClassifyQuota(ana), await takeClassifyQuota(ana)], [true, true, false]);
  assert.equal(await takeClassifyQuota("bia@x.com"), true);
  delete process.env.CLASSIFY_DAILY_LIMIT;

  for (let i = 0; i < 10; i++) assert.equal(await assistantQuotaError(ana), null);
  assert.match((await assistantQuotaError(ana))!, /Aguarde um minuto/);
  assert.equal(await aiQuotaError(ana), null); // counted apart from the assistant
  assert.equal(await speechQuotaError(ana), null);
  process.env.AI_DAILY_LIMIT = "3";
  assert.equal(await aiQuotaError(ana), null);
  assert.equal(await aiQuotaError(ana), null);
  assert.match((await aiQuotaError(ana))!, /Limite de 3 solicitações à IA em 24 horas/);
  assert.equal(await aiQuotaError("bia@x.com"), null);
  assert.equal(dailyLimit("20", 150), 20);
  for (const bad of [undefined, "", "abc", "0", "-3"]) assert.equal(dailyLimit(bad, 150), 150);

  // Database down: the assistant keeps working
  state.failOn = /./;
  const error = console.error;
  console.error = () => {};
  assert.equal(await assistantQuotaError(ana), null);
  console.error = error;

  console.log("assistant-db: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
