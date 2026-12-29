// Runs an action the user already confirmed (or a low-risk one). Returns the text shown as done.
import { revalidateTag } from "next/cache";
import type { PreparedAction } from "./assistant-tools";
import { createCalendarEvent } from "./calendar";
import { closingStatus, createClickupTask, getClickupTask, inScopeList, listStatuses, updateClickupTask } from "./clickup";
import { createFinanceTransactions, deleteFinanceTransaction, updateFinanceTransaction } from "./finance";
import { formatCurrencyBRL, type PaymentMethod } from "./finance-model";
import { createTemplateDraft, markEmailsRead } from "./gmail";
import { appendQuickNote, changeAssistantMemory, getDefaultClickupList } from "./prefs";
import { dueForKey } from "./task-dates";
import { getCurrentUserEmail } from "./user";

export async function loadScopedTask(taskId: string) {
  const snap = await getClickupTask(taskId);
  if (!inScopeList(snap.listId)) throw new Error("Tarefa fora das listas configuradas.");
  return snap;
}

export async function executeAction(action: PreparedAction, token: string): Promise<string> {
  const str = (key: string) => String(action.input[key] ?? "");
  const list = (key: string) => (Array.isArray(action.input[key]) ? (action.input[key] as string[]) : []);

  switch (action.tool) {
    case "create_clickup_task": {
      const listId = await getDefaultClickupList().catch(() => "");
      if (!listId) throw new Error("Nenhuma lista padrão do ClickUp configurada.");
      await createClickupTask(listId, {
        name: str("title"),
        description: str("description") || "Criada pelo Assistente Pessoal (My View)",
        dueMs: str("dueKey") ? dueForKey(str("dueKey")) : null,
      });
      revalidateTag("tasks");
      return `Tarefa criada: ${str("title")}`;
    }
    case "complete_clickup_task": {
      const snap = await loadScopedTask(str("taskId"));
      const closing = closingStatus(await listStatuses(snap.listId));
      if (!closing) throw new Error("Lista sem status de conclusão.");
      await updateClickupTask(snap.id, { status: closing });
      revalidateTag("tasks");
      return `Tarefa concluída: ${str("title")}`;
    }
    case "postpone_clickup_task": {
      const snap = await loadScopedTask(str("taskId"));
      await updateClickupTask(snap.id, { dueMs: dueForKey(str("dateKey")) });
      revalidateTag("tasks");
      return `Tarefa adiada para ${str("dateKey").split("-").reverse().join("/")}: ${str("title")}`;
    }
    case "create_calendar_event":
      await createCalendarEvent(token, {
        title: str("title"),
        description: str("description") || "Agendado pelo Assistente Pessoal (My View)",
        startIso: str("startIso"),
        endIso: str("endIso"),
      });
      return `Evento agendado: ${str("title")}`;
    case "create_gmail_draft":
      await createTemplateDraft(token, { threadId: str("threadId"), to: str("to"), subject: str("subject"), body: str("body") });
      return `Rascunho criado no Gmail para ${str("to")}`;
    case "mark_emails_read":
      await markEmailsRead(token, list("emailIds"));
      return `${list("emailIds").length} e-mail(s) marcado(s) como lido(s)`;
    case "add_finance_transaction": {
      const email = await getCurrentUserEmail();
      if (!email) throw new Error("Sessão expirada.");
      await createFinanceTransactions(email, {
        type: str("type") === "income" ? "income" : "expense",
        scope: str("scope") === "pj" ? "pj" : "pf",
        title: str("title"),
        amountCents: Number(str("amountCents")),
        category: str("category"),
        date: str("date"),
        status: str("status") === "pending" ? "pending" : "paid",
        paymentMethod: str("paymentMethod") as PaymentMethod,
      });
      return `Lançado no Financeiro: ${str("title")}, ${formatCurrencyBRL(Number(str("amountCents")))}`;
    }
    case "update_finance_transaction": {
      const email = await getCurrentUserEmail();
      if (!email) throw new Error("Sessão expirada.");
      // Only the fields shown on the card are in the input.
      const has = (key: string) => action.input[key] !== undefined;
      const saved = await updateFinanceTransaction(email, str("id"), {
        ...(has("title") ? { title: str("title") } : {}),
        ...(has("amountCents") ? { amountCents: Number(str("amountCents")) } : {}),
        ...(has("category") ? { category: str("category") } : {}),
        ...(has("date") ? { date: str("date") } : {}),
        ...(has("status") ? { status: str("status") === "pending" ? "pending" : "paid" } : {}),
        ...(has("paymentMethod") ? { paymentMethod: str("paymentMethod") as PaymentMethod } : {}),
        ...(has("scope") ? { scope: str("scope") === "pj" ? "pj" : "pf" } : {}),
      });
      if (!saved) throw new Error("Lançamento não encontrado. Ele pode ter sido apagado.");
      return `Alterado no Financeiro: ${saved.title}, ${formatCurrencyBRL(saved.amountCents)}`;
    }
    case "delete_finance_transaction": {
      const email = await getCurrentUserEmail();
      if (!email) throw new Error("Sessão expirada.");
      const { deletedCount } = await deleteFinanceTransaction(email, str("id"), str("series") === "future");
      if (!deletedCount) throw new Error("Lançamento não encontrado. Ele pode ter sido apagado.");
      return `Apagado do Financeiro: ${str("title")}${deletedCount > 1 ? ` (${deletedCount} meses)` : ""}`;
    }
    case "append_quick_note":
      await appendQuickNote(str("note"));
      return "Nota adicionada";
    case "save_memory":
      await changeAssistantMemory((current) => [...current, str("fact")]);
      return `Memória salva: ${str("fact")}`;
    case "delete_memory": {
      const facts = new Set(list("facts"));
      await changeAssistantMemory((current) => current.filter((m) => !facts.has(m)));
      return "Memória atualizada";
    }
    default:
      throw new Error("Ferramenta desconhecida.");
  }
}
