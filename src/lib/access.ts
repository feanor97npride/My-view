import { neon } from "@neondatabase/serverless";
import { revalidateTag, unstable_cache } from "next/cache";
import { cache } from "react";
import {
  ALL_MODULE_PATHS,
  MASTER_ADMIN_EMAIL,
  defaultAccessConfig,
  isMasterAdmin,
  normalizeEmail,
  resolveUserAccess,
  sanitizeModules,
  type AccessConfig,
  type UserAccessRule,
} from "./access-model";
import { logError } from "./logger";
import { getCurrentUserEmail } from "./user";

export * from "./access-model";

const ACCESS_KEY = "system:access_control";

function normalizeConfig(raw: unknown): AccessConfig {
  if (!raw || typeof raw !== "object") return defaultAccessConfig();
  const obj = raw as Partial<AccessConfig>;
  const defaultModules = Array.isArray(obj.defaultModules)
    ? sanitizeModules(obj.defaultModules)
    : [...ALL_MODULE_PATHS];
  const users: Record<string, UserAccessRule> = {};
  if (obj.users && typeof obj.users === "object") {
    for (const [k, v] of Object.entries(obj.users)) {
      const email = normalizeEmail(k || v?.email);
      if (!email || !email.includes("@")) continue;
      if (email === MASTER_ADMIN_EMAIL) continue; // Master Admin is immutable
      const role = v?.role === "admin" ? "admin" : "user";
      const active = typeof v?.active === "boolean" ? v.active : true;
      const modules = sanitizeModules(v?.modules);
      const updatedAt = typeof v?.updatedAt === "string" ? v.updatedAt : new Date().toISOString();
      const rule: UserAccessRule = { email, role, active, modules, updatedAt };
      if (typeof v?.note === "string" && v.note.trim()) {
        rule.note = v.note.trim().slice(0, 140);
      }
      users[email] = rule;
    }
  }
  return { defaultModules, users };
}

// Uncached read, required before any write so a stale or failed read never overwrites the saved rules.
// Throws when the database is unavailable.
export async function readAccessConfig(): Promise<AccessConfig> {
  const sql = neon(process.env.DATABASE_URL ?? "");
  const rows = await sql`SELECT value FROM preferences WHERE key = ${ACCESS_KEY} LIMIT 1`;
  return normalizeConfig(rows[0]?.value);
}

const fetchAccessConfigCached = unstable_cache(
  readAccessConfig,
  ["system-access-control"],
  { revalidate: 60, tags: ["access"] },
);

// null = rules could not be read. Callers must refuse access, never fall back to the open defaults.
export const getAccessConfig = cache(async (): Promise<AccessConfig | null> => {
  return fetchAccessConfigCached().catch((err) => {
    logError("access", "Falha ao ler as regras de acesso", err);
    return null;
  });
});

export async function saveAccessConfig(next: AccessConfig): Promise<AccessConfig> {
  const clean = normalizeConfig(next);
  const sql = neon(process.env.DATABASE_URL ?? "");
  await sql`
    INSERT INTO preferences (key, value, updated_at)
    VALUES (${ACCESS_KEY}, ${JSON.stringify(clean)}::jsonb, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
  revalidateTag("access");
  return clean;
}

export const getCurrentUserAccess = cache(async () => {
  const email = await getCurrentUserEmail();
  // Signed-out visitors and the Master Admin do not depend on the saved rules.
  const config = email && !isMasterAdmin(email) ? await getAccessConfig() : null;
  return resolveUserAccess(email, config);
});

export async function listKnownEmails(): Promise<string[]> {
  const set = new Set<string>([MASTER_ADMIN_EMAIL]);

  const envRaw = process.env.ALLOWED_EMAILS?.trim() || process.env.ALLOWED_EMAIL?.trim() || "";
  for (const part of envRaw.split(/[\s,;]+/)) {
    const clean = part.replace(/^["']+|["']+$/g, "").trim().toLowerCase();
    if (clean && clean !== "*" && clean.includes("@")) set.add(clean);
  }

  try {
    const sql = neon(process.env.DATABASE_URL ?? "");
    const rows = await sql`SELECT DISTINCT split_part(key, ':', 1) AS email FROM preferences WHERE key LIKE '%@%:%' LIMIT 100`;
    for (const r of rows) {
      const e = normalizeEmail(String(r.email ?? ""));
      if (e && e.includes("@")) set.add(e);
    }
  } catch {
    // ignore DB lookup failures
  }

  return [...set].sort();
}
