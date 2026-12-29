import { neon } from "@neondatabase/serverless";
import { logError } from "./logger";

/**
 * Counts one use and says whether it is within the limit. A single statement does both, so
 * simultaneous requests cannot slip past it. The window starts at the first use.
 */
export async function takeQuota(email: string, name: string, limit: number, windowMs: number, now = Date.now()): Promise<boolean> {
  const sql = neon(process.env.DATABASE_URL ?? "");
  const key = `${email.trim().toLowerCase()}:quota_${name}`;
  const fresh = JSON.stringify({ start: now, count: 1 });
  const rows = await sql`
    INSERT INTO preferences (key, value) VALUES (${key}, ${fresh}::jsonb)
    ON CONFLICT (key) DO UPDATE SET
      value = CASE
        WHEN (preferences.value->>'start')::bigint <= ${now - windowMs}::bigint THEN ${fresh}::jsonb
        ELSE jsonb_set(preferences.value, '{count}', to_jsonb((preferences.value->>'count')::int + 1))
      END,
      updated_at = now()
    WHERE (preferences.value->>'start')::bigint <= ${now - windowMs}::bigint
       OR (preferences.value->>'count')::int < ${limit}::int
    RETURNING key`;
  return rows.length > 0;
}

export function dailyLimit(raw: string | undefined, fallback: number): number {
  const n = Number(raw?.trim() || NaN);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

// null = may go on; otherwise the message for the user.
async function quotaError(email: string, name: string, what: string, perMinute: number, perDay: number): Promise<string | null> {
  try {
    if (!(await takeQuota(email, `${name}_minute`, perMinute, 60_000))) {
      return `Muitas ${what} em pouco tempo. Aguarde um minuto e tente de novo.`;
    }
    if (!(await takeQuota(email, `${name}_day`, perDay, 24 * 60 * 60_000))) {
      return `Limite de ${perDay} ${what} em 24 horas atingido. Tente novamente mais tarde.`;
    }
  } catch (err) {
    // A database hiccup should not take the feature down.
    logError(name, "Falha ao verificar o limite de uso", err);
  }
  return null;
}

export const assistantQuotaError = (email: string) =>
  quotaError(email, "assistant", "mensagens", 10, dailyLimit(process.env.ASSISTANT_DAILY_LIMIT, 150));

// Automatic classification of new e-mails. Counted one by one; over the limit the e-mail waits for a later load.
export async function takeClassifyQuota(email: string): Promise<boolean> {
  try {
    return await takeQuota(email, "classify_day", dailyLimit(process.env.CLASSIFY_DAILY_LIMIT, 500), 24 * 60 * 60_000);
  } catch (err) {
    logError("classify", "Falha ao verificar o limite de uso", err);
    return true;
  }
}

// Drafts, summaries and the daily briefing share one count.
export const aiQuotaError = (email: string) =>
  quotaError(email, "ai", "solicitações à IA", 20, dailyLimit(process.env.AI_DAILY_LIMIT, 200));

// One newsletter is read aloud in many short pieces, so these are much higher.
export const speechQuotaError = (email: string) =>
  quotaError(email, "speech", "leituras em voz alta", 90, dailyLimit(process.env.SPEECH_DAILY_LIMIT, 1500));
