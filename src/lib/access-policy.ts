// Which modules unlock each server capability. Having ANY module of the list is enough,
// because some widgets are shared (e.g. tasks show up in Hoje, Semana and ClickUp).
// Pure on purpose: used by API routes, pages and scripts/test-access.ts.
import type { ModulePath, UserAccess } from "./access-model";

export const CAPABILITIES = {
  tasks: ["/", "/semana", "/clickup"],
  // Creating a task is also offered from an e-mail or a Drive file.
  createTask: ["/", "/semana", "/clickup", "/emails", "/drive"],
  // E-mails can become calendar blocks.
  agenda: ["/", "/semana", "/emails"],
  home: ["/"],
  emails: ["/emails"],
  emailCategories: ["/emails", "/configuracoes"],
  newsletters: ["/newsletters", "/emails"],
  drive: ["/drive"],
  github: ["/github"],
  finance: ["/financeiro"],
} as const satisfies Record<string, readonly ModulePath[]>;

export type Capability = keyof typeof CAPABILITIES;

export type AccessDenial = { status: 401 | 403 | 503; error: string };

// null = allowed. Without a capability it only requires an active account.
export function accessDenial(access: UserAccess, capability?: Capability): AccessDenial | null {
  if (!access.email) return { status: 401, error: "Sessão expirada. Entre novamente no portal." };
  if (access.unavailable) {
    return { status: 503, error: "Não foi possível verificar suas permissões agora. Tente novamente em instantes." };
  }
  if (!access.active) return { status: 403, error: "Conta desativada pelo administrador." };
  if (capability && !can(access, capability)) {
    return { status: 403, error: "Sem permissão para este módulo." };
  }
  return null;
}

export function can(access: UserAccess, capability: Capability): boolean {
  return access.active && CAPABILITIES[capability].some((m) => access.allowedModules.includes(m));
}

// Assistant tools not listed here only touch the assistant's own memory or already-filtered context.
const TOOL_CAPABILITY: Record<string, Capability> = {
  create_clickup_task: "createTask",
  complete_clickup_task: "tasks",
  postpone_clickup_task: "tasks",
  create_calendar_event: "agenda",
  create_gmail_draft: "emails",
  mark_emails_read: "emails",
  append_quick_note: "home",
  query_finances: "finance",
  add_finance_transaction: "finance",
  update_finance_transaction: "finance",
  delete_finance_transaction: "finance",
  search_google_drive: "drive",
  read_google_drive_file: "drive",
};
const OPEN_TOOLS = new Set(["save_memory", "delete_memory", "search_personal_history"]);

export function canUseTool(access: UserAccess, tool: string): boolean {
  const capability = TOOL_CAPABILITY[tool];
  // Unknown tools are refused, so a new tool must be classified before it works.
  return capability ? can(access, capability) : access.active && OPEN_TOOLS.has(tool);
}
