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

export function assistantDailyLimit(raw = process.env.ASSISTANT_DAILY_LIMIT): number {
  const n = Number(raw?.trim() || NaN);
  return Number.isInteger(n) && n > 0 ? n : 150;
}

// null = may go on; otherwise the message for the user.
export async function assistantQuotaError(email: string): Promise<string | null> {
  try {
    if (!(await takeQuota(email, "assistant_minute", 10, 60_000))) {
      return "Muitas mensagens em pouco tempo. Aguarde um minuto e tente de novo.";
    }
    const daily = assistantDailyLimit();
    if (!(await takeQuota(email, "assistant_day", daily, 24 * 60 * 60_000))) {
      return `Limite de ${daily} mensagens em 24 horas atingido. Tente novamente mais tarde.`;
    }
  } catch (err) {
    // A database hiccup should not take the assistant down.
    logError("assistant", "Falha ao verificar o limite de uso", err);
  }
  return null;
}
