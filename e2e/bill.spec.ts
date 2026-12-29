import { clearFinance, day, expect, listTransactions, test } from "./fixtures";

test.beforeEach(async ({ context }) => clearFinance(context.request));

type Saved = { title: string; amountCents: number; date: string; status: string; paymentMethod: string };

test("cria conta a pagar a partir do e-mail, depois de conferir, e avisa se já existe", async ({ page, context }) => {
  const saved = async () => (await listTransactions(context.request, day(5).slice(0, 7))) as unknown as Saved[];
  await page.goto("/emails?categoria=financeiro");
  const button = page.getByRole("button", { name: /Criar conta a pagar/ });
  await button.click();

  await expect(page.getByRole("heading", { name: "Novo lançamento" })).toBeVisible();
  await expect(page.locator('input[type="date"]')).toHaveValue(day(5));
  await expect(page.locator("form input:focus")).toHaveValue("Banco X: Fatura do cartão");
  expect(await saved()).toHaveLength(0);

  // Triage shortcuts stay quiet behind the form: "a" on a form button does not archive the e-mail.
  await page.getByRole("button", { name: "Fechar", exact: true }).focus();
  await page.keyboard.press("a");
  await expect(page.getByRole("heading", { name: "Fatura do cartão" })).toBeVisible();

  await page.getByRole("button", { name: "Salvar lançamento" }).click();
  await expect(page.getByText("Conta criada no")).toBeVisible();
  const [bill] = await saved();
  expect(bill).toMatchObject({ amountCents: 123456, date: day(5), status: "pending", paymentMethod: "boleto" });

  await page.reload();
  await button.click();
  await expect(page.getByRole("alert").filter({ hasText: "Já existe" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Novo lançamento" })).toBeHidden();
});
