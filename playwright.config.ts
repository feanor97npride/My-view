// Browser tests (npm run test:e2e). Run "npm run build" first: they use the production build.
import { defineConfig } from "@playwright/test";
import { createECDH } from "node:crypto";
import { BASE_URL, PORT, SECRET, USER_EMAIL } from "./e2e/env";

const ecdh = createECDH("prime256v1");
ecdh.generateKeys();
const vapid = { publicKey: ecdh.getPublicKey("base64url"), // 32 bytes, with any leading zero kept
  privateKey: Buffer.from(ecdh.getPrivateKey("hex").padStart(64, "0"), "hex").toString("base64url") };

export default defineConfig({
  testDir: "./e2e",
  workers: 1, // one server and one in-memory database for all tests
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    screenshot: "only-on-failure",
    trace: "off",
  },
  webServer: {
    // Cached data from an earlier run would not match the new, empty database.
    command: `rm -rf .next/cache/fetch-cache && npx next start -p ${PORT}`,
    url: `${BASE_URL}/login`,
    reuseExistingServer: false,
    // Fake values only. They replace anything set in the shell or in .env files.
    env: {
      NODE_OPTIONS: "--experimental-strip-types --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./e2e/fake-services.mjs",
      TZ: "UTC", // as in production: the user's time zone differs from the server's
      NO_PROXY: "localhost,127.0.0.1",
      AUTH_SECRET: SECRET,
      AUTH_TRUST_HOST: "true",
      AUTH_URL: BASE_URL,
      AUTH_GOOGLE_ID: "fake",
      AUTH_GOOGLE_SECRET: "fake",
      DATABASE_URL: "postgresql://u:p@ep-e2e.neon.tech/db",
      // A throwaway pair, only for the tests. The test subscription never reaches a real push service.
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
      CRON_SECRET: "e2e-cron",
      ANTHROPIC_API_KEY: "fake",
      CLICKUP_API_TOKEN: "fake",
      CLICKUP_LISTS: "111:Lista",
      GITHUB_TOKEN: "",
      ALLOWED_EMAILS: USER_EMAIL,
      MASTER_ADMIN_EMAIL: USER_EMAIL,
    },
  },
});
