import assert from "node:assert/strict";
import { resolveUserAccess, MASTER_ADMIN_EMAIL } from "../src/lib/access-model";
import { canUseTool } from "../src/lib/access-policy";
import { decisionFrom } from "../src/lib/assistant-confirm";
import { MAX_TOOL_ROUNDS, runAssistantLoop, type LoopMessage, type ModelReply } from "../src/lib/assistant-loop";
import { TOOLS, needsConfirmation, prepareAction, type PrepareContext } from "../src/lib/assistant-tools";

const ctx: PrepareContext = {
  now: new Date("2026-12-24T01:30:00Z"), // still 23 Dec in Brasília
  tz: "America/Sao_Paulo",
  memory: ["Prefere manhãs", "Cliente KES é prioridade", "Não marcar às sextas"],
  emails: [{ id: "m1", sender: "Ana <ana@x.com>", subject: "Contrato" }],
  loadTransaction: async (id) => {
    if (id !== "f1" && id !== "f2") throw new Error("Lançamento não encontrado.");
    return {
      id, type: "expense", scope: "pf", title: "Mercado", amountCents: 8990, category: "alimentacao", date: "2026-12-20", status: "paid",
      paymentMethod: "pix", isRecurring: id === "f2", recurrenceGroupId: id === "f2" ? "g1" : null, notes: "", createdAt: "",
    };
  },
  loadTask: async (id) => {
    if (id !== "t1") throw new Error("Tarefa fora das listas configuradas.");
    return { title: "Enviar proposta" };
  },
};
const prepare = (tool: string, input: Record<string, unknown>) => prepareAction(tool, input, ctx);
const toolReply = (id: string, name = "create_clickup_task"): ModelReply => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id, name, input: {} }] });

async function main() {
  // Only reading and the user's own notes run without asking
  const direct = TOOLS.map((t) => t.name).filter((n) => !needsConfirmation(n, false));
  assert.deepEqual(direct.sort(), ["append_quick_note", "query_finances", "read_google_drive_file", "save_memory", "search_google_drive", "search_personal_history"]);
  // After reading third-party text, not even memory and notes
  assert.equal(needsConfirmation("save_memory", true), true);
  assert.equal(needsConfirmation("append_quick_note", true), true);
  assert.equal(needsConfirmation("ferramenta_nova", false), true);
  // Every offered tool is classified for permissions
  const master = resolveUserAccess(MASTER_ADMIN_EMAIL, null);
  for (const t of TOOLS) assert.equal(canUseTool(master, t.name), true, t.name);

  // The card shows real names and dates in the user's time zone
  const task = await prepare("create_clickup_task", { title: " Ligar ", due: "tomorrow" });
  assert.equal(task.label, 'Criar tarefa "Ligar" para 24/12/2026');
  assert.equal(task.input.dueKey, "2026-12-24");
  assert.equal((await prepare("complete_clickup_task", { taskId: "t1", title: "Outra coisa" })).label, 'Concluir a tarefa "Enviar proposta"');
  await assert.rejects(prepare("complete_clickup_task", { taskId: "de-outra-lista" }), /fora das listas/);
  await assert.rejects(prepare("postpone_clickup_task", { taskId: "t1", when: "algum dia" }), /Data inválida/);

  const ev = await prepare("create_calendar_event", { title: "Foco", startIso: "2026-12-24T10:00:00-03:00", endIso: "2026-12-24T14:00:00Z" });
  assert.equal(ev.label, 'Agendar "Foco" em 24/12/2026, das 10:00 às 11:00');
  await assert.rejects(prepare("create_calendar_event", { title: "x", startIso: "2026-12-24T10:00:00", endIso: "2026-12-24T11:00:00" }), /fuso/);
  await assert.rejects(prepare("create_calendar_event", { title: "x", startIso: "2026-12-24T10:00:00Z", endIso: "2026-12-24T09:00:00Z" }), /depois do início/);

  const draft = await prepare("create_gmail_draft", { threadId: "th", to: "ana@x.com", subject: "Oi", body: "Texto inteiro" });
  assert.match(draft.label, /ana@x\.com.*não envia/);
  assert.match(draft.details!, /Texto inteiro/);
  await assert.rejects(prepare("create_gmail_draft", { threadId: "th", to: "a@x.com, b@y.com", subject: "", body: "x" }), /único endereço/);

  const read = await prepare("mark_emails_read", { emailIds: ["m1", "inventado"] });
  assert.deepEqual(read.input.emailIds, ["m1"]);
  await assert.rejects(prepare("mark_emails_read", { emailIds: ["inventado"] }));

  assert.deepEqual((await prepare("delete_memory", { match: "2" })).input.facts, ["Cliente KES é prioridade"]);
  assert.deepEqual((await prepare("delete_memory", { match: "manhãs" })).input.facts, ["Prefere manhãs"]);
  await assert.rejects(prepare("delete_memory", { match: "" })); // used to match, and erase, everything
  await assert.rejects(prepare("ferramenta_nova", {}), /desconhecida/);

  // Finance entries: amount and date are checked, and the card shows exactly what will be saved
  const tx = await prepare("add_finance_transaction", { type: "expense", title: "Mercado", amount: 89.9, category: "alimentacao" });
  assert.match(tx.label, /^Lançar despesa "Mercado" de R\$\s89,90 em 23\/12\/2026$/);
  assert.equal(tx.details, "Categoria: Alimentação · PF · Pix · paga");
  assert.deepEqual([tx.input.amountCents, tx.input.date, tx.input.status], ["8990", "2026-12-23", "paid"]);
  const later = await prepare("add_finance_transaction", { type: "income", title: "Nota", amount: "1.250,50", category: "alimentacao", date: "2026-12-30", scope: "pj" });
  assert.deepEqual([later.input.amountCents, later.input.category, later.input.status, later.input.scope], ["125050", "outros_receita", "pending", "pj"]);
  for (const bad of [{ title: "x" }, { title: "x", amount: -1 }, { amount: 5 }, { title: "x", amount: 5, date: "2026-02-30" }]) {
    await assert.rejects(prepare("add_finance_transaction", bad));
  }
  assert.equal(needsConfirmation("add_finance_transaction", false), true);

  // Edits show before and after, keep only what changes; ids outside the account are refused
  const edit = await prepare("update_finance_transaction", { id: "f1", amount: 95, title: "Mercado", status: "pending" });
  assert.match(edit.label, /^Alterar despesa "Mercado" de R\$\s89,90 em 20\/12\/2026$/);
  assert.match(edit.details!, /^Valor: R\$\s89,90 → R\$\s95,00 · Situação: paga → pendente$/);
  assert.deepEqual(edit.input, { id: "f1", amountCents: "9500", status: "pending" });
  assert.match((await prepare("update_finance_transaction", { id: "f2", date: "2026-12-21" })).details!, /só este mês da série$/);
  for (const bad of [{ id: "f1" }, { id: "f1", amount: 89.9 }, { id: "f1", amount: -2 }, { id: "f1", category: "salario" }, { id: "f1", date: "ontem" }, { id: "outro", amount: 1 }]) {
    await assert.rejects(prepare("update_finance_transaction", bad), JSON.stringify(bad));
  }
  const del = await prepare("delete_finance_transaction", { id: "f1", series: "future" });
  assert.match(del.label, /^Apagar despesa "Mercado" de R\$\s89,90 em 20\/12\/2026$/);
  assert.equal(del.input.series, "only"); // not a series
  assert.match((await prepare("delete_finance_transaction", { id: "f2", series: "future" })).label, /e os meses seguintes$/);
  assert.equal((await prepare("delete_finance_transaction", { id: "f2" })).input.series, "only");
  await assert.rejects(prepare("delete_finance_transaction", { id: "outro" }));
  for (const t of ["update_finance_transaction", "delete_finance_transaction"]) assert.equal(needsConfirmation(t, false), true);

  // Loop: results go back paired with their request, errors included
  let seen: LoopMessage[] = [];
  const replies: ModelReply[] = [
    { stop_reason: "tool_use", content: [{ type: "tool_use", id: "a", name: "ok", input: {} }, { type: "tool_use", id: "b", name: "falha", input: {} }] },
    { stop_reason: "end_turn", content: [{ type: "text", text: "Pronto" }] },
  ];
  const done = await runAssistantLoop({
    messages: [{ role: "user", content: "oi" }],
    callModel: async (m) => { seen = m; return replies.shift()!; },
    runTool: async (t) => { if (t.name === "falha") throw new Error("quebrou"); return "ok"; },
  });
  assert.deepEqual(done, { text: "Pronto", incomplete: false });
  assert.deepEqual(seen[2].content, [
    { type: "tool_result", tool_use_id: "a", content: "ok" },
    { type: "tool_result", tool_use_id: "b", is_error: true, content: '{"error":"quebrou"}' },
  ]);

  // Step limit: tools are turned off for the last answer, which is marked as incomplete
  const allowed: boolean[] = [];
  let ran = 0;
  const limited = await runAssistantLoop({
    messages: [{ role: "user", content: "oi" }],
    callModel: async (_m, allow) => { allowed.push(allow); return allow ? toolReply(String(allowed.length)) : { stop_reason: "end_turn", content: [{ type: "text", text: "Fiz 4 de 6" }] }; },
    runTool: async () => { ran++; return "ok"; },
  });
  assert.equal(ran, MAX_TOOL_ROUNDS);
  assert.deepEqual(allowed, [true, true, true, true, false]);
  assert.deepEqual(limited, { text: "Fiz 4 de 6", incomplete: true });

  // A request cut off by the token limit is never executed
  const cut = await runAssistantLoop({
    messages: [{ role: "user", content: "oi" }],
    callModel: async () => ({ ...toolReply("x"), stop_reason: "max_tokens" }),
    runTool: async () => assert.fail("não deveria executar"),
  });
  assert.equal(cut.incomplete, true);

  // Spoken or typed decision: only a clear yes or no
  for (const t of ["Sim", "sim.", "Confirmo!", "Pode confirmar"]) assert.equal(decisionFrom(t), "yes", t);
  for (const t of ["Não", "cancelar", "não, cancela"]) assert.equal(decisionFrom(t), "no", t);
  for (const t of ["sim, mas às 15h", "não sei", "cancela a reunião de amanhã", ""]) assert.equal(decisionFrom(t), null, t);

  console.log("assistant: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
