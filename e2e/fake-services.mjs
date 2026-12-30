// Preloaded into the Next server during the browser tests (see playwright.config.ts). Every outgoing
// request is answered here, so the tests need no network, account or key, and nothing leaves the machine.
import { boletoLine, pdfWith } from "./boleto-sample.mjs";
import { PGlite } from "@electric-sql/pglite";
import { ensureCoreSchema } from "../src/lib/schema.ts";

const db = new PGlite();
const textParsers = new Proxy({}, { get: () => (v) => v, has: () => true }); // Neon sends every value as text
const ready = ensureCoreSchema((strings, ...values) =>
  db.query(strings.reduce((q, part, i) => `${q}$${i}${part}`), values),
);

async function run(exec, q) {
  const r = await exec.query(q.query, q.params, { rowMode: "array", parsers: textParsers });
  return { command: "", rowCount: r.rows.length, rowAsArray: true, fields: r.fields, rows: r.rows };
}

async function neon(body) {
  await ready;
  try {
    if (!body.queries) return Response.json(await run(db, body));
    const results = await db.transaction(async (tx) => {
      const out = [];
      for (const q of body.queries) out.push(await run(tx, q));
      return out;
    });
    return Response.json({ results });
  } catch (err) {
    console.error("[fake] SQL:", err.message);
    return Response.json({ message: err.message }, { status: 400 });
  }
}

// --- Gmail ---
const hoursAgo = (h) => String(Date.now() - h * 3_600_000);

const soon = new Date(Date.now() + 5 * 86_400_000).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }).slice(0, 5);
// Boleto due in 7 days, R$ 1.240,00: not the same as the e-mail text, to show which one wins.
const boleto = pdfWith([boletoLine(124000, new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10))]);
const MAIL = [
  { id: "a1", from: "Ana Lima <ana@cliente.com>", subject: "Aprovar proposta comercial", hours: 3 },
  { id: "a2", from: "Bruno <bruno@cliente.com>", subject: "Urgente: contrato pendente", hours: 26 },
  { id: "f1", from: "Banco X <cobranca@banco.com>", subject: "Fatura do cartão", hours: 30, snippet: `Total R$ 1.234,56 vence ${soon}. Boleto anexo.`, pdf: true },
  { id: "n1", from: "Jornal <news@jornal.com>", subject: "Edição de hoje", hours: 5, bulk: true },
];
const message = (m) => ({
  id: m.id,
  threadId: `t${m.id}`,
  snippet: m.snippet ?? "Trecho de exemplo",
  internalDate: hoursAgo(m.hours),
  labelIds: ["INBOX", "UNREAD"],
  payload: {
    headers: [
      { name: "From", value: m.from },
      { name: "Subject", value: m.subject },
      ...(m.bulk ? [{ name: "List-Unsubscribe", value: "<x>" }] : []),
    ],
    ...(m.pdf ? { parts: [{ filename: "boleto.pdf", mimeType: "application/pdf", body: { size: boleto.length, attachmentId: "anexo1" } }] } : {}),
  },
});

function gmail(url) {
  const one = url.pathname.match(/\/messages\/(\w+)$/);
  if (url.pathname.includes("/attachments/")) return Response.json({ data: boleto.toString("base64url") });
  if (one) return Response.json(message(MAIL.find((m) => m.id === one[1]) ?? MAIL[0]));
  if (url.pathname.endsWith("/messages")) return Response.json({ messages: MAIL.map((m) => ({ id: m.id })) });
  return Response.json({ messages: [], threads: [], labels: [] });
}

// --- Anthropic ---
const answer = (text) => Response.json({ stop_reason: "end_turn", content: [{ type: "text", text }] });
const callTool = (name, input) =>
  Response.json({ stop_reason: "tool_use", content: [{ type: "tool_use", id: `tool_${Math.random()}`, name, input }] });

// The assistant "understands" only the sentences the tests send.
function anthropic(body) {
  const last = body.messages.at(-1).content;
  if (typeof last === "string") {
    if (last.startsWith("Classifique")) return answer("informativo");
    if (last === "quanto gastei com mercado") return callTool("query_finances", { text: "mercado", type: "expense" });
    if (last === "lance mercado 50") {
      return callTool("add_finance_transaction", { type: "expense", title: "Mercado da esquina", amount: 50, category: "alimentacao" });
    }
    // Changing or deleting starts by looking the entry up.
    if (last === "mude o mercado para 70" || last === "apague o mercado") return callTool("query_finances", { text: "mercado" });
    return answer("Resposta de exemplo.");
  }
  const result = String(last.find((c) => c.type === "tool_result")?.content ?? "");
  if (result.includes('"expenses"')) {
    const r = JSON.parse(result);
    const asked = body.messages.findLast((m) => typeof m.content === "string").content;
    if (asked.startsWith("mude")) return callTool("update_finance_transaction", { id: r.entries[0].id, amount: 70 });
    if (asked.startsWith("apague")) return callTool("delete_finance_transaction", { id: r.entries[0].id });
    return answer(`Total ${r.expenses} em ${r.count}`);
  }
  return answer("Aguardando sua confirmação.");
}

// --- Google Calendar ---
function calendar(url) {
  if (url.pathname.includes("calendarList")) {
    return Response.json({ items: [{ id: "p", summary: "Principal", primary: true, timeZone: "America/Sao_Paulo" }] });
  }
  return Response.json({ items: [] });
}

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(String(input?.url ?? input));
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return realFetch(input, init);
  if (url.hostname.endsWith("neon.tech")) return neon(JSON.parse(init.body));
  if (url.hostname === "api.anthropic.com") return anthropic(JSON.parse(init.body));
  if (url.hostname === "api.clickup.com") return Response.json({ tasks: [], teams: [], last_page: true });
  if (url.hostname.startsWith("gmail") || url.pathname.startsWith("/gmail/")) return gmail(url);
  if (url.pathname.startsWith("/calendar/")) return calendar(url);
  if (url.hostname.endsWith("googleapis.com")) return Response.json({});
  console.error("[fake] no answer for", url.hostname);
  return new Response("{}", { status: 404 });
};
