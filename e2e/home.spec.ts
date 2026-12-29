import { addExpense, clearFinance, day, expect, test } from "./fixtures";

test.beforeEach(async ({ context }) => clearFinance(context.request));

test("contas a vencer: cartão, aviso no topo e leitura em voz", async ({ page, context }) => {
  await addExpense(context.request, "Aluguel", 150000, day(-3));
  await addExpense(context.request, "Luz", 20000, day(2));
  await addExpense(context.request, "Longe", 999, day(30));
  const spoken: string[] = [];
  await page.route("**/api/tts", (route) => {
    spoken.push(route.request().postData() ?? "");
    return route.fulfill({ status: 503, body: "{}" });
  });
  await page.goto("/");

  const card = page.getByLabel("Contas a vencer");
  await expect(card).toContainText("Aluguel");
  await expect(card).toContainText("Atrasada desde");
  await expect(card).toContainText("Luz");
  await expect(card).not.toContainText("Longe");
  const alert = page.getByRole("link", { name: /^Contas:/ });
  await expect(alert).toHaveText("Contas: 1 conta atrasada, 1 vence em até 3 dias");

  await page.getByRole("button", { name: /Ouvir meu dia/ }).click();
  await expect.poll(() => spoken.join(" ")).toContain("1 conta atrasada, 1 vence em até 3 dias");

  await card.locator("li", { hasText: "Aluguel" }).getByRole("button", { name: "Marcar paga" }).click();
  await expect(alert).toHaveText("Contas: 1 conta vence em até 3 dias");
});

for (const [name, viewport] of [
  ["computador", { width: 1280, height: 900 }],
  ["celular", { width: 390, height: 780 }],
  ["tela baixa", { width: 1280, height: 620 }],
] as const) {
  test(`aviso de Desfazer visível sobre o quadro de alertas (${name})`, async ({ page, context }) => {
    await page.setViewportSize(viewport);
    await addExpense(context.request, "Internet", 9990, day(1));
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Foco, alertas e lembretes" })).toBeVisible();

    const card = page.getByLabel("Contas a vencer");
    await card.getByRole("button", { name: "Marcar paga" }).click();
    const undo = page.getByRole("button", { name: "Desfazer" });
    await expect(undo).toBeInViewport({ ratio: 1 });
    // Nothing on top of the button: what is at its corners and centre is the button itself.
    await expect
      .poll(() =>
        undo.evaluate((button) => {
          const r = button.getBoundingClientRect();
          return [0.05, 0.5, 0.95].every((x) =>
            [0.1, 0.5, 0.9].every((y) => button.contains(document.elementFromPoint(r.x + r.width * x, r.y + r.height * y))),
          );
        }),
      )
      .toBe(true);
    await undo.click();
    await expect(card).toContainText("Internet");
  });
}

test("tela Hoje com briefing salvo abre sem erro de hidratação", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /briefing/i }).click();
  await expect(page.getByRole("button", { name: /Obsidian/ }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("Resposta de exemplo.")).toBeVisible();
  await page.waitForLoadState("networkidle");
});
