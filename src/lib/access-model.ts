// Server value: client components must receive it by prop, the variable does not exist in the browser.
export function masterAdminEmail(raw?: string): string {
  const email = (raw ?? "").trim().toLowerCase();
  return email.includes("@") ? email : "marcos97.lotr@gmail.com";
}
export const MASTER_ADMIN_EMAIL = masterAdminEmail(process.env.MASTER_ADMIN_EMAIL);

export const APP_MODULES = [
  { href: "/", label: "Hoje", description: "Painel principal do dia, agenda e tarefas urgentes" },
  { href: "/semana", label: "Semana", description: "Carga horária e agenda dos próximos 7 dias" },
  { href: "/clickup", label: "ClickUp", description: "Gestão completa das listas e tarefas do ClickUp" },
  { href: "/financeiro", label: "Financeiro", description: "Gestão financeira pessoal, fluxo mensal e lançamentos manuais" },
  { href: "/emails", label: "E-mails", description: "Mesa de triagem inteligente do Gmail" },
  { href: "/newsletters", label: "Newsletters", description: "Player de boletins e resumos em áudio" },
  { href: "/drive", label: "Drive", description: "Arquivos recentes e criação rápida de Google Docs" },
  { href: "/github", label: "GitHub", description: "Repositórios, commits e status de CI ao vivo" },
  { href: "/conhecimento", label: "Conhecimento", description: "Base de Conhecimento Interna cifrada por projeto" },
  { href: "/indicadores", label: "Indicadores", description: "Métricas de produtividade e saúde das entregas" },
  { href: "/configuracoes", label: "Configurações", description: "Preferências, regras e tokens da conta" },
] as const;

export type ModulePath = (typeof APP_MODULES)[number]["href"];

export const ALL_MODULE_PATHS: ModulePath[] = APP_MODULES.map((m) => m.href);

export type UserRole = "admin" | "user";

export type UserAccessRule = {
  email: string;
  role: UserRole;
  active: boolean;
  modules: ModulePath[];
  note?: string;
  updatedAt: string;
};

export type AccessConfig = {
  defaultModules: ModulePath[];
  users: Record<string, UserAccessRule>;
};

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function isMasterAdmin(email: string | null | undefined): boolean {
  return normalizeEmail(email) === MASTER_ADMIN_EMAIL;
}

export function sanitizeModules(list: unknown): ModulePath[] {
  if (!Array.isArray(list)) return [];
  const valid = new Set<string>(ALL_MODULE_PATHS);
  const out: ModulePath[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item === "string" && valid.has(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item as ModulePath);
    }
  }
  return out;
}

export function defaultAccessConfig(): AccessConfig {
  return {
    defaultModules: [...ALL_MODULE_PATHS],
    users: {},
  };
}

export function isAdminEmail(email: string | null | undefined, config: AccessConfig): boolean {
  const norm = normalizeEmail(email);
  if (!norm) return false;
  if (isMasterAdmin(norm)) return true;
  const rule = config.users[norm];
  return Boolean(rule && rule.active && rule.role === "admin");
}

export type UserAccess = {
  email: string;
  isMaster: boolean;
  isAdmin: boolean;
  active: boolean;
  allowedModules: ModulePath[];
  unavailable?: boolean; // the rules could not be read, so access is refused for now
};

// `config` is null when the rules could not be loaded: everyone but the Master Admin is refused (fail closed).
export function resolveUserAccess(email: string | null | undefined, config: AccessConfig | null): UserAccess {
  const norm = normalizeEmail(email);
  if (!norm) {
    return { email: "", isMaster: false, isAdmin: false, active: false, allowedModules: [] };
  }
  if (isMasterAdmin(norm)) {
    return {
      email: norm,
      isMaster: true,
      isAdmin: true,
      active: true,
      allowedModules: [...ALL_MODULE_PATHS],
    };
  }
  if (!config) {
    return { email: norm, isMaster: false, isAdmin: false, active: false, allowedModules: [], unavailable: true };
  }
  const rule = config.users[norm];
  if (rule) {
    if (!rule.active) {
      return { email: norm, isMaster: false, isAdmin: false, active: false, allowedModules: [] };
    }
    if (rule.role === "admin") {
      return {
        email: norm,
        isMaster: false,
        isAdmin: true,
        active: true,
        allowedModules: [...ALL_MODULE_PATHS],
      };
    }
    return {
      email: norm,
      isMaster: false,
      isAdmin: false,
      active: true,
      allowedModules: sanitizeModules(rule.modules),
    };
  }
  return {
    email: norm,
    isMaster: false,
    isAdmin: false,
    active: true,
    allowedModules: sanitizeModules(config.defaultModules),
  };
}

export function canAccessPath(
  pathname: string,
  allowedModules: readonly string[],
  isAdmin: boolean,
): boolean {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return isAdmin;
  }
  if (pathname === "/") {
    return allowedModules.includes("/");
  }
  for (const mod of ALL_MODULE_PATHS) {
    if (mod !== "/" && (pathname === mod || pathname.startsWith(`${mod}/`))) {
      return allowedModules.includes(mod);
    }
  }
  return true;
}
