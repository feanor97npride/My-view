// The daily notice of bills to pay, for every account that turned it on. Runs with no one signed in.
import { can } from "./access-policy";
import { readAccessConfig } from "./access";
import { resolveUserAccess, type AccessConfig } from "./access-model";
import { isAllowedEmail } from "./allowed-email";
import { listOpenBills } from "./finance";
import { logError } from "./logger";
import { listSubscriptions, markSent, sendPush, type Send } from "./push";
import { billsMessage } from "./push-model";
import { DEFAULT_TZ, dayKey } from "./task-dates";

// Someone removed or blocked after turning it on stops receiving.
function mayReceive(email: string, config: AccessConfig): boolean {
  const allowed = process.env.ALLOWED_EMAILS?.trim() || process.env.ALLOWED_EMAIL?.trim();
  if (!isAllowedEmail({ email, email_verified: true }, allowed)) return false;
  return can(resolveUserAccess(email, config), "finance");
}

export async function sendBillAlerts(now = new Date(), send: Send = sendPush): Promise<{ sent: number; failed: number }> {
  const today = dayKey(now, DEFAULT_TZ);
  const pending = (await listSubscriptions()).filter((s) => s.lastSentDay !== today); // a repeated run does not notify twice
  // Uncached: throws, and nothing is sent, when the rules cannot be read.
  const config = await readAccessConfig();
  let sent = 0;
  let failed = 0;
  for (const email of new Set(pending.map((s) => s.email))) {
    try {
      if (!mayReceive(email, config)) continue;
      const message = billsMessage(await listOpenBills(email, today, 1), today);
      if (!message) continue;
      for (const target of pending.filter((s) => s.email === email)) {
        if (await send(target, message)) {
          await markSent(target.endpoint, today);
          sent++;
        } else failed++;
      }
    } catch (err) {
      logError("push", "Falha ao montar o aviso de contas", err);
      failed++;
    }
  }
  return { sent, failed };
}
