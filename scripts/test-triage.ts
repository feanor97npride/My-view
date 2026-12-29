// Run: node --experimental-strip-types --no-warnings scripts/test-triage.ts
import assert from "node:assert/strict";
import { agruparInformativos, buildQueue, filaOf, extractFinance, financeDueDays, billDraft, dueDateKey, maisBarulhento, resumir, senderInfo, tituloResumo, type TriItem } from "../src/lib/triage.ts";

let n = 0;
const mk = (category: string, unread: boolean, receivedAt: string, sender = `P${n} <p${n}@x.com>`, subject = `s${n}`): TriItem => ({
  id: `m${n++}`, threadId: `t${n}`, sender, subject, snippet: "", receivedAt, unread, category, when: "agora", url: "u",
});

// senderInfo
assert.deepEqual(senderInfo('"Ana Souza" <Ana@Gmail.com>'), { nome: "Ana Souza", email: "ana@gmail.com", dominio: "gmail.com" });
assert.deepEqual(senderInfo("a@b.com"), { nome: "a@b.com", email: "a@b.com", dominio: "b.com" });
assert.equal(senderInfo("").nome, "(sem remetente)");

// default queue: unread only, Ação > Financeiro > Agendamento > Trabalho > Pessoal, oldest first, never Informativo
const fin = mk("financeiro", true, "2026-11-17T10:00:00Z");
const acaoNew = mk("acao", true, "2026-11-18T10:00:00Z");
const acaoOld = mk("acao", true, "2026-11-16T10:00:00Z");
const age = mk("agendamento", true, "2026-11-15T10:00:00Z");
const trab = mk("trabalho", true, "2026-11-14T10:00:00Z");
const lida = mk("acao", false, "2026-11-10T10:00:00Z");
const info = mk("informativo", true, "2026-11-01T10:00:00Z");
const all = [info, lida, trab, age, acaoNew, fin, acaoOld];
assert.deepEqual(buildQueue(all, null).map((i) => i.id), [acaoOld.id, acaoNew.id, fin.id, age.id, trab.id]);
assert.deepEqual(buildQueue([info, lida], null), []);

// filtered queue: that category only, unread first, then oldest
assert.deepEqual(buildQueue(all, "acao").map((i) => i.id), [acaoOld.id, acaoNew.id, lida.id]);
assert.deepEqual(buildQueue(all, "informativo").map((i) => i.id), [info.id]);
assert.deepEqual(buildQueue(all, "aguardando"), []);

// resumir + title
const r = resumir(all);
assert.equal(r.total, 7);
assert.equal(r.importantes, 4); // acaoNew, fin, acaoOld, age unread
assert.equal(r.importantesTotal, 5);
assert.equal(r.importantesTriados, 1);
assert.equal(r.porCategoria.acao, 3);
assert.deepEqual(tituloResumo(r), { total: "7 e-mails.", destaque: "Só 4 precisam de você." });
assert.deepEqual(tituloResumo(resumir([mk("acao", true, "2026-11-18T10:00:00Z")])), { total: "1 e-mail.", destaque: "Só 1 precisa de você." });
assert.deepEqual(tituloResumo(resumir([lida])), { total: "1 e-mail.", destaque: "Tudo em dia." });
assert.deepEqual(tituloResumo(resumir([])), { total: "0 e-mails.", destaque: "Tudo em dia." });

// informativo groups: by address, noisiest first; noisiest needs 3+
const nl = (t: string, subject: string) => mk("informativo", false, t, "News <n@news.com>", subject);
const grupos = agruparInformativos([nl("2026-11-16T10:00:00Z", "a"), nl("2026-11-18T10:00:00Z", "c"), nl("2026-11-17T10:00:00Z", "b"), mk("informativo", false, "2026-11-18T09:00:00Z", "Solo <s@x.com>", "z"), trab]);
assert.equal(grupos.length, 2);
assert.equal(grupos[0].qtd, 3);
assert.equal(grupos[0].linha, "c"); // most recent subject
assert.deepEqual(grupos[0].assuntos, ["c", "b", "a"]);
assert.equal(maisBarulhento(grupos)?.email, "n@news.com");
assert.equal(maisBarulhento(grupos.slice(1)), null); // only 1 e-mail
assert.equal(maisBarulhento([]), null);

// archived (inInbox: false) counts as triado and leaves the queue
const arquivado: TriItem = { ...mk("acao", true, "2026-11-18T11:00:00Z"), inInbox: false };
assert.deepEqual(buildQueue([arquivado], null), []);
assert.deepEqual(buildQueue([arquivado], "acao"), []);
assert.equal(resumir([arquivado]).importantes, 0);
assert.equal(resumir([arquivado]).importantesTriados, 1);
assert.deepEqual(resumir([arquivado]).porCategoria, {}); // the queue number does not include it

const triado: TriItem = { ...mk("agendamento", true, "2026-11-18T11:00:00Z"), triado: true, calendarEventId: "ev1" };
assert.deepEqual(buildQueue([triado], null), []);
assert.equal(resumir([triado]).importantes, 0);

// extractFinance + urgent financeiro (<= 3 days) beats acao
assert.deepEqual(extractFinance("Fatura fechou: R$ 1.482,90 com vencimento em 20/11"), {
  valor: "R$ 1.482,90",
  vencimento: "20/11",
});
assert.deepEqual(extractFinance("Boleto vence amanhã no valor R$ 99,00"), {
  valor: "R$ 99,00",
  vencimento: "amanhã",
});
const refNow = new Date("2026-11-18T12:00:00Z");
assert.equal(financeDueDays("20/11", refNow), 2);
assert.equal(financeDueDays("hoje", refNow), 0);
// 31 Dec 22:00 in Brasília: "today" and the default year are still the local ones
assert.equal(financeDueDays("31/12", new Date("2027-01-01T01:00:00Z")), 0);
const finUrgente = mk("financeiro", true, "2026-11-18T10:00:00Z", "Banco <b@x.com>", "Fatura R$ 500,00 vence 20/11");
assert.equal(buildQueue([acaoOld, finUrgente], null, refNow)[0].id, finUrgente.id);

// finer categories roll up into their queue
assert.equal(filaOf("compras"), "informativo");
assert.equal(filaOf("promocao"), "informativo");
assert.equal(filaOf("social"), "informativo");
assert.equal(filaOf("seguranca"), "acao");
assert.equal(filaOf("viagens"), "agendamento");
assert.equal(filaOf("saude"), "pessoal");
assert.equal(filaOf("educacao"), "pessoal");
assert.equal(filaOf("financeiro"), "financeiro");
{
  const sub = [
    mk("seguranca", true, "2026-11-18T10:00:00Z"),
    mk("viagens", true, "2026-11-18T09:00:00Z"),
    mk("compras", true, "2026-11-18T08:00:00Z"),
    mk("promocao", true, "2026-11-18T07:00:00Z", "Loja <promo@loja.com>"),
    mk("saude", true, "2026-11-18T06:00:00Z"),
  ];
  // default queue: informativo family never enters it; seguranca ranks as Ação, viagens as Agendamento, saude as Pessoal
  assert.deepEqual(buildQueue(sub, null).map((i) => i.category), ["seguranca", "viagens", "saude"]);
  // filtering by a queue includes its finer categories
  assert.deepEqual(buildQueue(sub, "informativo").map((i) => i.category).sort(), ["compras", "promocao"]);
  assert.equal(buildQueue(sub, "acao").length, 1);
  const r = resumir(sub);
  assert.equal(r.porCategoria.informativo, 2);
  assert.equal(r.porCategoria.acao, 1);
  assert.equal(r.porCategoria.agendamento, 1);
  assert.equal(r.porCategoria.pessoal, 1);
  assert.equal(r.importantesTotal, 2); // seguranca (Ação) + viagens (Agendamento)
  assert.equal(agruparInformativos(sub).reduce((n, g) => n + g.qtd, 0), 2);
}

// Due dates without a year fall within six months of the reference; "hoje"/"amanhã" count from it
const dec = new Date("2026-12-30T15:00:00Z");
assert.equal(dueDateKey("05/01", dec), "2027-01-05");
assert.equal(dueDateKey("28/12", new Date("2027-01-02T15:00:00Z")), "2026-12-28");
assert.equal(dueDateKey("31/12/26", dec), "2026-12-31");
assert.equal(dueDateKey("hoje", dec), "2026-12-30");
assert.equal(dueDateKey("amanhã", new Date("2026-12-31T15:00:00Z")), "2027-01-01");
assert.equal(dueDateKey("31/02", dec), null);
assert.equal(dueDateKey(undefined, dec), null);
assert.equal(financeDueDays("05/01", dec), 6);

const bill = billDraft({ sender: "Banco X <c@banco.com>", subject: "Fatura", snippet: "Total R$ 1.234,56 vence 05/01. Boleto anexo.", receivedAt: dec.toISOString() });
assert.deepEqual(bill, { title: "Banco X: Fatura", amount: "1234,56", date: "2027-01-05", boleto: true });
assert.deepEqual(billDraft({ sender: "Luz", subject: "Sua conta chegou", snippet: "", receivedAt: dec.toISOString() }), {
  title: "Luz: Sua conta chegou", amount: "", date: "", boleto: false,
});

console.log("triage: ok");
