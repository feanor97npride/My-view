import { formatCurrencyBRL, type Bills } from "./finance-model";
import { addDaysKey } from "./task-dates";

export type PushTarget = { endpoint: string; keys: { p256dh: string; auth: string } };
export type PushMessage = { title: string; body: string; url: string };

// The server sends to whatever address the browser hands over, so only the browsers' push services pass.
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
const KEY = /^[A-Za-z0-9_+/=-]{10,200}$/;

export function parseSubscription(raw: unknown): PushTarget | null {
  const s = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const { p256dh, auth } = s?.keys ?? {};
  if (typeof s?.endpoint !== "string" || s.endpoint.length > 1000 || typeof p256dh !== "string" || typeof auth !== "string") return null;
  if (!KEY.test(p256dh) || !KEY.test(auth)) return null;
  const url = URL.canParse(s.endpoint) ? new URL(s.endpoint) : null;
  if (url?.protocol !== "https:" || url.port || !PUSH_HOSTS.test(url.hostname)) return null;
  return { endpoint: s.endpoint, keys: { p256dh, auth } };
}

const MAX_LINES = 4;

// What is late, due today or due tomorrow. Null when there is nothing to say. `bills` comes from pickBills(…, 1).
export function billsMessage(bills: Bills, todayKey: string): PushMessage | null {
  const all = [...bills.overdue, ...bills.upcoming];
  if (all.length === 0) return null;
  const tomorrow = addDaysKey(todayKey, 1);
  const when = (date: string) => (date < todayKey ? "Atrasada" : date === tomorrow ? "Amanhã" : "Hoje");
  const lines = all.slice(0, MAX_LINES).map((t) => `${when(t.date)}: ${t.title} · ${formatCurrencyBRL(t.amountCents)}`);
  if (all.length > MAX_LINES) lines.push(`e mais ${all.length - MAX_LINES}`);
  return {
    title: `${all.length === 1 ? "1 conta" : `${all.length} contas`} a pagar · ${formatCurrencyBRL(bills.totalCents)}`,
    body: lines.join("\n"),
    url: "/financeiro",
  };
}
