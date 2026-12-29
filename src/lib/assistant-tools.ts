// Assistant tools: definitions, which ones need the user's confirmation, and how each request becomes
// a proposal the user can read. No network here on purpose: covered by scripts/test-assistant.ts.
import {
  ALL_FINANCE_CATEGORIES,
  PAYMENT_METHODS,
  formatCurrencyBRL,
  getCategoryMeta,
  getPaymentMethodLabel,
  parseCurrencyToCents,
  type FinanceStatus,
  type FinanceTransaction,
  type FinanceType,
  type PaymentMethod,
} from "./finance-model";
import { dayKey, isDayKey, isPostpone, postponeKey } from "./task-dates";

export const TOOLS = [
  {
    name: "create_clickup_task",
    description: "Cria uma nova tarefa no ClickUp para o usuário.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Título objetivo da tarefa" },
        due: { type: "string", enum: ["today", "tomorrow", "none"], description: "Prazo da tarefa" },
        description: { type: "string", description: "Descrição opcional" },
      },
      required: ["title"],
    },
  },
  {
    name: "complete_clickup_task",
    description: "Marca uma tarefa existente do ClickUp como concluída usando seu taskId.",
    input_schema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "ID exato da tarefa no ClickUp" },
      },
      required: ["taskId"],
    },
  },
  {
    name: "postpone_clickup_task",
    description: "Adia uma tarefa do ClickUp para amanhã, segunda-feira ou uma data YYYY-MM-DD.",
    input_schema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "ID exato da tarefa no ClickUp" },
        when: { type: "string", description: "'tomorrow', 'monday' ou data 'YYYY-MM-DD'" },
      },
      required: ["taskId", "when"],
    },
  },
  {
    name: "create_calendar_event",
    description: "Cria um evento ou bloco de foco na Google Agenda do usuário.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Título do evento/bloco" },
        startIso: { type: "string", description: "Data/hora início em ISO 8601 com fuso (ex: 2026-11-21T10:00:00-03:00)" },
        endIso: { type: "string", description: "Data/hora fim em ISO 8601 com fuso" },
        description: { type: "string", description: "Descrição opcional" },
      },
      required: ["title", "startIso", "endIso"],
    },
  },
  {
    name: "create_gmail_draft",
    description: "Cria um rascunho de resposta no Gmail dentro de uma conversa existente.",
    input_schema: {
      type: "object",
      properties: {
        threadId: { type: "string", description: "threadId do e-mail" },
        to: { type: "string", description: "E-mail do destinatário" },
        subject: { type: "string", description: "Assunto da conversa" },
        body: { type: "string", description: "Texto completo do rascunho em português" },
      },
      required: ["threadId", "to", "subject", "body"],
    },
  },
  {
    name: "mark_emails_read",
    description: "Marca um ou mais e-mails como lidos no Gmail.",
    input_schema: {
      type: "object",
      properties: {
        emailIds: { type: "array", items: { type: "string" }, description: "Lista de IDs de e-mail" },
      },
      required: ["emailIds"],
    },
  },
  {
    name: "append_quick_note",
    description: "Adiciona uma anotação ou lembrete nas Notas Rápidas desta conta.",
    input_schema: {
      type: "object",
      properties: {
        note: { type: "string", description: "Texto curto da anotação" },
      },
      required: ["note"],
    },
  },
  {
    name: "save_memory",
    description: "Salva uma preferência, contato VIP, regra pessoal ou fato duradouro na memória de longo prazo desta conta.",
    input_schema: {
      type: "object",
      properties: {
        fact: { type: "string", description: "Fato curto para lembrar no futuro" },
      },
      required: ["fact"],
    },
  },
  {
    name: "delete_memory",
    description: "Remove um item da memória de longo prazo quando o usuário pedir para esquecer ou atualizar uma regra.",
    input_schema: {
      type: "object",
      properties: {
        match: { type: "string", description: "Trecho do texto ou número do item na memória" },
      },
      required: ["match"],
    },
  },
  {
    name: "search_personal_history",
    description: "Busca por palavra-chave no histórico completo de e-mails sincronizados (inclusive lidos/arquivados), notas rápidas, tarefas do ClickUp e memória pessoal.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Termo, nome, assunto ou palavra-chave para buscar" },
        scope: {
          type: "string",
          enum: ["all", "emails", "notes", "tasks", "memory"],
          description: "Escopo da busca (padrão: all)",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "query_finances",
    description:
      "Consulta o Financeiro desta conta: totais de despesas e receitas e os lançamentos de um período. Use sempre que perguntarem quanto gastaram, receberam ou o que falta pagar.",
    input_schema: {
      type: "object",
      properties: {
        month: { type: "string", description: "Mês final YYYY-MM (padrão: mês atual)" },
        months: { type: "integer", description: "Quantos meses contar até o mês final, de 1 a 24 (padrão: 1)" },
        type: { type: "string", enum: ["expense", "income"], description: "Só despesas ou só receitas" },
        text: { type: "string", description: "Palavra na descrição ou categoria, ex.: mercado, aluguel. Omita para o total geral" },
      },
    },
  },
  {
    name: "add_finance_transaction",
    description: "Registra uma despesa ou receita no Financeiro desta conta (um único lançamento, sem repetição).",
    input_schema: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["expense", "income"] },
        title: { type: "string", description: "Descrição curta, ex.: Mercado" },
        amount: { type: "number", description: "Valor em reais, ex.: 89.9" },
        category: { type: "string", enum: ALL_FINANCE_CATEGORIES.map((c) => c.id) },
        date: { type: "string", description: "YYYY-MM-DD (padrão: hoje)" },
        status: { type: "string", enum: ["paid", "pending"], description: "Padrão: paid; pending se a data for futura" },
        paymentMethod: { type: "string", enum: PAYMENT_METHODS.map((p) => p.id), description: "Padrão: pix" },
        scope: { type: "string", enum: ["pf", "pj"], description: "Pessoa física ou jurídica (padrão: pf)" },
      },
      required: ["type", "title", "amount"],
    },
  },
  {
    name: "update_finance_transaction",
    description: "Altera um lançamento do Financeiro. Obtenha o id com query_finances. Informe só o que muda. Em série recorrente, altera só o mês indicado.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "string", description: "id exato devolvido por query_finances" },
        title: { type: "string" },
        amount: { type: "number", description: "Novo valor em reais" },
        category: { type: "string", enum: ALL_FINANCE_CATEGORIES.map((c) => c.id) },
        date: { type: "string", description: "YYYY-MM-DD" },
        status: { type: "string", enum: ["paid", "pending"] },
        paymentMethod: { type: "string", enum: PAYMENT_METHODS.map((p) => p.id) },
        scope: { type: "string", enum: ["pf", "pj"] },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_finance_transaction",
    description: "Apaga um lançamento do Financeiro. Obtenha o id com query_finances.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "string", description: "id exato devolvido por query_finances" },
        series: { type: "string", enum: ["only", "future"], description: "Série recorrente: só este mês (padrão) ou este e os seguintes" },
      },
      required: ["id"],
    },
  },
  {
    name: "search_google_drive",
    description: "Busca arquivos e documentos no Google Drive do usuário por nome ou conteúdo.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Termo de busca (ou vazio para arquivos recentes)" },
        type: { type: "string", enum: ["all", "doc", "sheet", "slide", "pdf", "folder"], description: "Tipo de arquivo" },
      },
      required: ["query"],
    },
  },
  {
    name: "read_google_drive_file",
    description: "Lê o conteúdo textual de um Google Doc, Planilha ou arquivo de texto do Google Drive pelo fileId.",
    input_schema: {
      type: "object",
      properties: {
        fileId: { type: "string", description: "ID do arquivo no Google Drive" },
        mimeType: { type: "string", description: "mimeType retornado por search_google_drive" },
      },
      required: ["fileId"],
    },
  },
];

// Tools whose results carry text written by other people.
const THIRD_PARTY = new Set(["search_personal_history", "search_google_drive", "read_google_drive_file"]);
const READ_ONLY = new Set([...THIRD_PARTY, "query_finances"]);
// The user's own notes and memory: visible in the reply and easy to undo, so they run right away...
const LOW_RISK = new Set(["save_memory", "append_quick_note"]);

/**
 * Everything that changes data waits for the user. ...except LOW_RISK tools, unless this turn already
 * read e-mail or file contents: text written by third parties must not plant a memory by itself.
 */
export function needsConfirmation(tool: string, readThirdPartyContent: boolean): boolean {
  if (READ_ONLY.has(tool)) return false;
  return !LOW_RISK.has(tool) || readThirdPartyContent;
}

export const readsThirdPartyContent = (tool: string) => THIRD_PARTY.has(tool);

export type PreparedAction = {
  tool: string;
  input: Record<string, string | string[]>; // exactly what will run; built from what the card shows
  label: string;
  details?: string;
};

export type PrepareContext = {
  now: Date;
  tz: string;
  memory: string[];
  emails: { id: string; sender: string; subject: string }[];
  loadTask: (taskId: string) => Promise<{ title: string }>; // throws when out of scope
  loadTransaction: (id: string) => Promise<FinanceTransaction>; // throws when not found in this account
};

const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;
const formatDay = (key: string) => key.split("-").reverse().join("/");
const describe = (tx: FinanceTransaction) =>
  `${tx.type === "income" ? "receita" : "despesa"} "${tx.title}" de ${formatCurrencyBRL(tx.amountCents)} em ${formatDay(tx.date)}`;

// Validates the model's request and resolves names and dates, so the user confirms facts and not ids.
export async function prepareAction(tool: string, raw: Record<string, unknown>, ctx: PrepareContext): Promise<PreparedAction> {
  const str = (key: string) => (typeof raw[key] === "string" || typeof raw[key] === "number" ? String(raw[key]).trim() : "");
  const need = (key: string, what: string) => {
    const v = str(key);
    if (!v) throw new Error(`Faltou informar ${what}.`);
    return v;
  };

  switch (tool) {
    case "create_clickup_task": {
      const title = need("title", "o título da tarefa").slice(0, 200);
      const due = str("due");
      const dueKey = due === "today" ? dayKey(ctx.now, ctx.tz) : due === "tomorrow" ? postponeKey("tomorrow", ctx.now, ctx.tz) : "";
      const description = str("description");
      return {
        tool,
        input: { title, dueKey, description },
        label: `Criar tarefa "${title}"${dueKey ? ` para ${formatDay(dueKey)}` : " sem prazo"}`,
        ...(description ? { details: description } : {}),
      };
    }
    case "complete_clickup_task": {
      const taskId = need("taskId", "a tarefa");
      const { title } = await ctx.loadTask(taskId);
      return { tool, input: { taskId, title }, label: `Concluir a tarefa "${title}"` };
    }
    case "postpone_clickup_task": {
      const taskId = need("taskId", "a tarefa");
      const when = str("when") || "tomorrow";
      if (!isDayKey(when) && !isPostpone(when)) throw new Error("Data inválida. Use tomorrow, monday ou YYYY-MM-DD.");
      const dateKey = isDayKey(when) ? when : postponeKey(when as "tomorrow" | "monday", ctx.now, ctx.tz);
      const { title } = await ctx.loadTask(taskId);
      return { tool, input: { taskId, title, dateKey }, label: `Adiar a tarefa "${title}" para ${formatDay(dateKey)}` };
    }
    case "create_calendar_event": {
      const title = need("title", "o título do evento").slice(0, 200);
      const startIso = need("startIso", "o início");
      const endIso = need("endIso", "o fim");
      if (!ISO_WITH_ZONE.test(startIso) || !ISO_WITH_ZONE.test(endIso)) {
        throw new Error("Use data e hora em ISO 8601 com fuso, por exemplo 2026-11-21T10:00:00-03:00.");
      }
      const start = new Date(startIso);
      const end = new Date(endIso);
      if (!(end.getTime() > start.getTime())) throw new Error("O fim precisa ser depois do início.");
      const day = (d: Date) => formatDay(dayKey(d, ctx.tz));
      const hour = (d: Date) => d.toLocaleTimeString("pt-BR", { timeZone: ctx.tz, hour: "2-digit", minute: "2-digit" });
      const until = day(start) === day(end) ? hour(end) : `${day(end)} ${hour(end)}`;
      const description = str("description");
      return {
        tool,
        input: { title, startIso, endIso, description },
        label: `Agendar "${title}" em ${day(start)}, das ${hour(start)} às ${until}`,
        ...(description ? { details: description } : {}),
      };
    }
    case "create_gmail_draft": {
      const threadId = need("threadId", "a conversa");
      const to = need("to", "o destinatário");
      if (!EMAIL.test(to)) throw new Error("Destinatário inválido: informe um único endereço de e-mail.");
      const subject = str("subject") || "(sem assunto)";
      const body = need("body", "o texto do rascunho");
      return {
        tool,
        input: { threadId, to, subject, body },
        label: `Criar rascunho no Gmail para ${to} (não envia)`,
        details: `Assunto: ${subject}\n\n${body}`,
      };
    }
    case "mark_emails_read": {
      const ids = new Set(Array.isArray(raw.emailIds) ? raw.emailIds.map(String) : []);
      const found = ctx.emails.filter((e) => ids.has(e.id));
      if (found.length === 0) throw new Error("Nenhum desses e-mails está na lista recente.");
      return {
        tool,
        input: { emailIds: found.map((e) => e.id) },
        label: `Marcar ${found.length === 1 ? "1 e-mail como lido" : `${found.length} e-mails como lidos`}`,
        details: found.map((e) => `${e.sender}: ${e.subject}`).join("\n"),
      };
    }
    case "add_finance_transaction": {
      const type: FinanceType = str("type") === "income" ? "income" : "expense";
      const title = need("title", "a descrição do lançamento").slice(0, 120);
      const cents = parseCurrencyToCents(typeof raw.amount === "number" ? raw.amount : str("amount"));
      if (!cents) throw new Error("Valor inválido: informe um número maior que zero.");
      const today = dayKey(ctx.now, ctx.tz);
      const date = str("date") || today;
      if (!isDayKey(date)) throw new Error("Data inválida. Use YYYY-MM-DD.");
      const found = ALL_FINANCE_CATEGORIES.find((c) => c.id === str("category") && c.type === type);
      const category = found?.id ?? (type === "income" ? "outros_receita" : "outros_despesa");
      const status: FinanceStatus = str("status") === "pending" || (!str("status") && date > today) ? "pending" : "paid";
      const paymentMethod: PaymentMethod = PAYMENT_METHODS.find((p) => p.id === str("paymentMethod"))?.id ?? "pix";
      const scope = str("scope") === "pj" ? "pj" : "pf";
      const state = status === "pending" ? "pendente" : type === "income" ? "recebida" : "paga";
      return {
        tool,
        input: { type, title, amountCents: String(cents), category, date, status, paymentMethod, scope },
        label: `Lançar ${type === "income" ? "receita" : "despesa"} "${title}" de ${formatCurrencyBRL(cents)} em ${formatDay(date)}`,
        details: `Categoria: ${getCategoryMeta(category, type).label} · ${scope.toUpperCase()} · ${getPaymentMethodLabel(paymentMethod)} · ${state}`,
      };
    }
    case "update_finance_transaction": {
      const tx = await ctx.loadTransaction(need("id", "o lançamento"));
      const input: Record<string, string> = { id: tx.id };
      const changes: string[] = [];
      const change = (key: string, what: string, from: string, to: string, value: string) => {
        if (from === to) return;
        input[key] = value;
        changes.push(`${what}: ${from} → ${to}`);
      };
      if (str("title")) change("title", "Descrição", tx.title, str("title").slice(0, 120), str("title").slice(0, 120));
      if (raw.amount !== undefined && raw.amount !== "") {
        const cents = parseCurrencyToCents(typeof raw.amount === "number" ? raw.amount : str("amount"));
        if (!cents) throw new Error("Valor inválido: informe um número maior que zero.");
        change("amountCents", "Valor", formatCurrencyBRL(tx.amountCents), formatCurrencyBRL(cents), String(cents));
      }
      if (str("category")) {
        const found = ALL_FINANCE_CATEGORIES.find((c) => c.id === str("category") && c.type === tx.type);
        if (!found) throw new Error("Categoria inválida para este lançamento.");
        change("category", "Categoria", getCategoryMeta(tx.category, tx.type).label, found.label, found.id);
      }
      if (str("date")) {
        if (!isDayKey(str("date"))) throw new Error("Data inválida. Use YYYY-MM-DD.");
        change("date", "Data", formatDay(tx.date), formatDay(str("date")), str("date"));
      }
      if (str("status") === "paid" || str("status") === "pending") {
        const name = (s: string) => (s === "pending" ? "pendente" : tx.type === "income" ? "recebida" : "paga");
        change("status", "Situação", name(tx.status), name(str("status")), str("status"));
      }
      const method = PAYMENT_METHODS.find((p) => p.id === str("paymentMethod"));
      if (method) change("paymentMethod", "Pagamento", getPaymentMethodLabel(tx.paymentMethod), method.label, method.id);
      if (str("scope") === "pf" || str("scope") === "pj") {
        change("scope", "Conta", tx.scope.toUpperCase(), str("scope").toUpperCase(), str("scope"));
      }
      if (changes.length === 0) throw new Error("Nada muda nesse lançamento.");
      const series = tx.recurrenceGroupId ? " · só este mês da série" : "";
      return { tool, input, label: `Alterar ${describe(tx)}`, details: changes.join(" · ") + series };
    }
    case "delete_finance_transaction": {
      const tx = await ctx.loadTransaction(need("id", "o lançamento"));
      const future = str("series") === "future" && !!tx.recurrenceGroupId;
      return {
        tool,
        input: { id: tx.id, series: future ? "future" : "only", title: tx.title },
        label: `Apagar ${describe(tx)}${future ? " e os meses seguintes" : ""}`,
        details: tx.recurrenceGroupId ? (future ? "Série recorrente: este mês e os seguintes." : "Série recorrente: só este mês.") : "Não dá para desfazer.",
      };
    }
    case "append_quick_note": {
      const note = need("note", "o texto da nota");
      return { tool, input: { note }, label: `Anotar nas Notas rápidas: ${note}` };
    }
    case "save_memory": {
      const fact = need("fact", "o que lembrar").slice(0, 200);
      return { tool, input: { fact }, label: `Salvar na memória: ${fact}` };
    }
    case "delete_memory": {
      const match = need("match", "o que esquecer").toLowerCase();
      const n = Number(match);
      const facts =
        Number.isInteger(n) && n >= 1 && n <= ctx.memory.length
          ? [ctx.memory[n - 1]]
          : ctx.memory.filter((m) => m.toLowerCase().includes(match));
      if (facts.length === 0) throw new Error("Nada na memória corresponde a esse trecho.");
      return { tool, input: { facts }, label: `Esquecer ${facts.length === 1 ? "1 item" : `${facts.length} itens`} da memória`, details: facts.join("\n") };
    }
    default:
      throw new Error("Ferramenta desconhecida.");
  }
}
