// Runs an action the user already confirmed (or a low-risk one). Returns the text shown as done.
import { revalidateTag } from "next/cache";
import type { PreparedAction } from "./assistant-tools";
import { createCalendarEvent } from "./calendar";
import { closingStatus, createClickupTask, getClickupTask, inScopeList, listStatuses, updateClickupTask } from "./clickup";
import { createTemplateDraft, markEmailsRead } from "./gmail";
import { addAssistantMemory, getAssistantMemory, getDefaultClickupList, getQuickNotes, setAssistantMemory, setQuickNotes } from "./prefs";
import { dueForKey } from "./task-dates";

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
    case "append_quick_note": {
      // A failed read must not replace the saved notes with a single line.
      const cur = (await getQuickNotes()).trim();
      await setQuickNotes(cur ? `${cur}\n- ${str("note")}` : `- ${str("note")}`);
      return "Nota adicionada";
    }
    case "save_memory":
      await addAssistantMemory(str("fact"));
      return `Memória salva: ${str("fact")}`;
    case "delete_memory": {
      const facts = new Set(list("facts"));
      await setAssistantMemory((await getAssistantMemory()).filter((m) => !facts.has(m)));
      return "Memória atualizada";
    }
    default:
      throw new Error("Ferramenta desconhecida.");
  }
}
