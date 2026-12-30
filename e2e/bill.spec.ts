import { clearFinance, day, expect, listTransactions, test } from "./fixtures";

test.beforeEach(async ({ context }) => clearFinance(context.request));

type Saved = { title: string; amountCents: number; date: string; status: string; paymentMethod: string };

test("cria conta a pagar a partir do boleto anexo, depois de conferir, e avisa se já existe", async ({ page, context }) => {
  const saved = async () => (await listTransactions(context.request, day(7).slice(0, 7))) as unknown as Saved[];
  await page.goto("/emails?categoria=financeiro");
  const button = page.getByRole("button", { name: /Criar conta a pagar/ });
  await button.click();

  await expect(page.getByRole("heading", { name: "Novo lançamento" })).toBeVisible();
  await expect(page.locator('input[type="date"]')).toHaveValue(day(7));
  await expect(page.locator("form input:focus")).toHaveValue("Banco X: Fatura do cartão");
  // The e-mail text says R$ 1.234,56 in five days; the attached boleto says otherwise and wins.
  await expect(page.getByText("Dados lidos do boleto em PDF")).toBeVisible();
  await expect(page.getByPlaceholder("0,00")).toHaveValue("1240,00");
  expect(await saved()).toHaveLength(0);

  // Triage shortcuts stay quiet behind the form: "a" on a form button does not archive the e-mail.
  await page.getByRole("button", { name: "Fechar", exact: true }).focus();
  await page.keyboard.press("a");
  await expect(page.getByRole("heading", { name: "Fatura do cartão" })).toBeVisible();

  await page.getByRole("button", { name: "Salvar lançamento" }).click();
  await expect(page.getByText("Conta criada no")).toBeVisible();
  const [bill] = await saved();
  expect(bill).toMatchObject({ amountCents: 124000, date: day(7), status: "pending", paymentMethod: "boleto" });

  await page.reload();
  await button.click();
  await expect(page.getByRole("alert").filter({ hasText: "Já existe" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Novo lançamento" })).toBeHidden();
});
