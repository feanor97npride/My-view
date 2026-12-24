import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { fetchWithTimeout } from "../src/lib/http";

const server = createServer((req, res) => {
  if (req.url === "/ok") res.writeHead(201, { "Content-Type": "application/json" }).end('{"a":"é"}');
  else if (req.url === "/vazio") res.writeHead(204).end();
  else if (req.url === "/meio") res.writeHead(200).write("come"); // never finishes the body
  // any other path never answers
});

async function main() {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const ok = await fetchWithTimeout("X", `${base}/ok`);
  assert.equal(ok.status, 201);
  assert.equal(ok.headers.get("content-type"), "application/json");
  assert.deepEqual(await ok.json(), { a: "é" });
  assert.equal((await fetchWithTimeout("X", `${base}/vazio`, { method: "DELETE" })).status, 204);

  await assert.rejects(fetchWithTimeout("O Gmail", `${base}/nunca`, {}, 60), /^Error: O Gmail demorou demais.*Tente de novo/);
  await assert.rejects(fetchWithTimeout("O Gmail", `${base}/meio`, {}, 60), /^Error: O Gmail demorou demais/);
  await assert.rejects(fetchWithTimeout("O ClickUp", `${base}/nunca`, { method: "POST" }, 60), /Confira lá se a ação foi feita/);
  server.closeAllConnections();
  server.close();

  // No server call to an outside service may go without a limit
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
  for (const file of [...files("src/lib"), ...files("src/app/api")].filter((f) => f.endsWith(".ts"))) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/\b(?:fetch|fetchFn)\(\s*(["'`]\/api\/)?/g)) {
      if (m[1] || /signal/.test(text.slice(m.index, m.index + 500))) continue;
      assert.fail(`${file}: fetch sem tempo limite; use fetchWithTimeout`);
    }
  }
  console.log("http: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
