import type { Page } from "@playwright/test";
import { addExpense, clearFinance, day, expect, listTransactions, test } from "./fixtures";

test.beforeEach(async ({ context }) => {
  await clearFinance(context.request);
  await context.request.delete("/api/assistant?clear=history");
});

async function openAssistant(page: Page) {
  await page.goto("/financeiro");
  await expect(page.getByText("Meu Financeiro").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("myview:open-assistant")));
  const box = page.getByPlaceholder("Peça algo ao seu assistente…");
  await expect(box).toBeVisible();
  return async (text: string) => {
    await box.fill(text);
    await box.press("Enter");
  };
}

test("consulta os gastos e só lança depois de confirmar", async ({ page, context }) => {
  await addExpense(context.request, "Mercado mensal", 12345, day(0), "paid");
  const send = await openAssistant(page);

  await send("quanto gastei com mercado");
  await expect(page.getByText(/Total R\$\s123,45 em 1/)).toBeVisible();

  await send("lance mercado 50");
  await expect(page.getByText(/Lançar despesa "Mercado da esquina"/)).toBeVisible();
  const saved = async () => (await listTransactions(context.request)).filter((t) => t.title === "Mercado da esquina").length;
  expect(await saved()).toBe(0);

  await page.getByRole("button", { name: /^Confirmar/ }).click();
  await expect(page.getByText(/Lançado no Financeiro/).first()).toBeVisible();
  expect(await saved()).toBe(1);
  // The screen behind the assistant shows the new entry without a reload.
  await expect(page.locator("main").first().getByText("Mercado da esquina").first()).toBeAttached();
});

test("histórico que chega atrasado não apaga nem repete mensagens", async ({ page }) => {
  await page.route("**/api/assistant", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    // The server reads the history at once; only the answer is slow to arrive.
    const response = await route.fetch();
    await new Promise((done) => setTimeout(done, 1500));
    await route.fulfill({ response });
  });
  for (const [round, question] of ["primeira pergunta", "segunda pergunta"].entries()) {
    const send = await openAssistant(page);
    await send(question);
    await expect(page.getByText("Resposta de exemplo.")).toHaveCount(round + 1);
    await page.waitForTimeout(2000); // let the late history land
    await expect(page.getByText("Resposta de exemplo.")).toHaveCount(round + 1);
    await expect(page.getByText(question, { exact: true })).toHaveCount(1);
  }
});
