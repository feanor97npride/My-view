import { expect, test } from "./fixtures";

// Headless browsers have no push service: the browser side is replaced, the server side is real. The
// test key is not a valid one, so the test notification fails while being encrypted and nothing leaves.
test("liga e desliga os avisos neste aparelho", async ({ page, context }) => {
  await page.addInitScript(() => {
    let current: unknown = null;
    const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
    const endpoint = "https://fcm.googleapis.com/fcm/send/teste";
    const pushManager = {
      getSubscription: async () => current,
      subscribe: async () => (current = { endpoint, toJSON: () => ({ endpoint, keys }), unsubscribe: async () => ((current = null), true) }),
    };
    const registration = { pushManager };
    Object.defineProperty(navigator, "serviceWorker", {
      value: { register: async () => registration, getRegistration: async () => registration, ready: Promise.resolve(registration) },
    });
    Object.defineProperty(window, "Notification", { value: { requestPermission: async () => "granted" } });
    Object.defineProperty(window, "PushManager", { value: class {} });
  });

  await page.goto("/financeiro");
  await page.getByRole("button", { name: "Ligar avisos" }).click();
  await expect(page.getByRole("button", { name: "Desligar avisos" })).toBeVisible();
  await page.getByRole("button", { name: "Desligar avisos" }).click();
  await expect(page.getByRole("button", { name: "Ligar avisos" })).toBeVisible();

  expect((await context.request.get("/sw.js")).headers()["content-type"]).toContain("javascript");
});

test("a rotina diária só roda com o segredo", async ({ playwright, baseURL }) => {
  const anonymous = await playwright.request.newContext({ baseURL });
  expect((await anonymous.get("/api/cron/bills")).status()).toBe(401);
  expect((await anonymous.get("/api/cron/bills", { headers: { Authorization: "Bearer errado" } })).status()).toBe(401);
  const ran = await anonymous.get("/api/cron/bills", { headers: { Authorization: "Bearer e2e-cron" } });
  expect(await ran.json()).toEqual({ sent: 0, failed: 0 });
  await anonymous.dispose();
});
