import assert from "node:assert/strict";
import { refreshGoogleToken } from "../src/lib/google-token.ts";

const reply = (status: number, body: unknown = {}) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const now = () => 1_000_000;

async function main() {
  const token = { accessToken: "velho", refreshToken: "r1", expiresAt: 1, sub: "u" };
  const failed = { ...token, error: "RefreshAccessTokenError" };

  // A successful renewal clears an earlier failure, so the session recovers by itself
  const ok = await refreshGoogleToken(failed, reply(200, { access_token: "novo", expires_in: 3600 }), now);
  assert.equal(ok.error, undefined);
  assert.equal(ok.accessToken, "novo");
  assert.equal(ok.expiresAt, 1_000_000 + 3_600_000);
  assert.equal(ok.refreshToken, "r1");
  assert.equal(ok.sub, "u");

  // Google unstable or offline: keep the session, do not force a new login
  for (const status of [429, 500, 503]) {
    assert.equal((await refreshGoogleToken(token, reply(status), now)).error, undefined);
  }
  const offline = (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch;
  assert.deepEqual(await refreshGoogleToken(token, offline, now), token);

  // Access really revoked: a new login is needed, and a transient failure does not hide that
  assert.equal((await refreshGoogleToken(token, reply(400, { error: "invalid_grant" }), now)).error, "RefreshAccessTokenError");
  assert.equal((await refreshGoogleToken(failed, reply(503), now)).error, "RefreshAccessTokenError");
  assert.equal((await refreshGoogleToken({ accessToken: "x" }, reply(200), now)).error, "RefreshAccessTokenError");

  console.log("google-token: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
