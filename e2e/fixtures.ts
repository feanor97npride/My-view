// Signed-in browser for every test, and a failed test when a page breaks in the browser.
import { test as base, expect, type APIRequestContext } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { BASE_URL, SECRET, USER_EMAIL } from "./env";

export const test = base.extend<{ pageErrors: string[] }>({
  context: async ({ context }, run) => {
    const token = await encode({
      secret: SECRET,
      salt: "authjs.session-token",
      token: { email: USER_EMAIL, name: "Teste", accessToken: "fake", refreshToken: "fake", expiresAt: Date.now() + 3_600_000 },
    });
    await context.addCookies([{ name: "authjs.session-token", value: token, url: BASE_URL, httpOnly: true }]);
    await run(context);
  },
  // Includes React's hydration errors (#418): the server's HTML differing from the browser's.
  pageErrors: [
    async ({ page }, run) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(`${new URL(page.url()).pathname}: ${e.message.slice(0, 200)}`));
      await run(errors);
      expect(errors, "erros no navegador").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

// A day relative to today, in the user's time zone.
export const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export async function addExpense(request: APIRequestContext, title: string, amountCents: number, date: string, status = "pending") {
  const res = await request.post("/api/finance/transactions", {
    data: { type: "expense", scope: "pf", category: "contas", paymentMethod: "pix", title, amountCents, date, status },
  });
  expect(res.ok()).toBeTruthy();
}

export async function listTransactions(request: APIRequestContext, month = day(0).slice(0, 7)) {
  const res = await request.get(`/api/finance/transactions?month=${month}`);
  return ((await res.json()) as { transactions: { id: string; title: string; amountCents: number }[] }).transactions;
}

// Each test starts with an empty Financeiro around today.
export async function clearFinance(request: APIRequestContext) {
  for (const offset of [-31, 0, 31]) {
    for (const t of await listTransactions(request, day(offset).slice(0, 7))) {
      await request.delete(`/api/finance/transactions/${t.id}`);
    }
  }
}
