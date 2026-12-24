import assert from "node:assert/strict";
import { withoutServerFields } from "../src/lib/session-response";

const req = (path: string) => new Request(`https://x.com${path}`);

async function main() {
  const headers = new Headers({ "content-type": "application/json" });
  headers.append("set-cookie", "a=1; Path=/");
  headers.append("set-cookie", "b=2; Path=/");
  const body = JSON.stringify({ user: { email: "ana@x.com" }, expires: "2030", accessToken: "ya29.segredo", novoCampo: "segredo" });

  const res = await withoutServerFields(req("/api/auth/session"), new Response(body, { headers }));
  const text = await res.text();
  assert.ok(!text.includes("segredo"));
  assert.deepEqual(JSON.parse(text), { user: { email: "ana@x.com" }, expires: "2030" });
  assert.deepEqual(res.headers.getSetCookie(), ["a=1; Path=/", "b=2; Path=/"]); // renewed token is kept

  // Signed out, garbage and other auth routes
  assert.equal(await (await withoutServerFields(req("/api/auth/session"), new Response("null"))).text(), "null");
  assert.equal(await (await withoutServerFields(req("/api/auth/session"), new Response("segredo"))).text(), "null");
  const other = new Response("x");
  assert.equal(await withoutServerFields(req("/api/auth/callback/google"), other), other);

  console.log("session-response: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
