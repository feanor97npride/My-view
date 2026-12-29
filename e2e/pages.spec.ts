// Every page opens without errors, with the browser in the same time zone as the server and in another one.
import { expect, test } from "./fixtures";

const PAGES = [
  "/", "/semana", "/clickup", "/financeiro", "/emails", "/newsletters", "/drive", "/github",
  "/conhecimento", "/indicadores", "/configuracoes", "/admin", "/landing", "/privacidade",
];

for (const timezoneId of ["America/Sao_Paulo", "UTC"]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });
    for (const path of PAGES) {
      test(`abre ${path}`, async ({ page }) => {
        const res = await page.goto(path);
        expect(res?.status()).toBeLessThan(400);
        await expect(page.locator("h1").first()).toBeVisible();
        await page.waitForLoadState("networkidle"); // hydration errors show up after the scripts run
      });
    }
  });
}
