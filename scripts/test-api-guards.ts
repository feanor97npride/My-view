// Every API handler, module page and settings action must check permission on the server.
// Fails when someone adds one without the check.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..", "src", "app");
const find = (dir: string, name: string) =>
  (readdirSync(dir, { recursive: true }) as string[])
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => f === name || f.endsWith(`/${name}`));

// Public on purpose: login itself and the metadata-only knowledge base status.
const PUBLIC_API = new Set(["auth/[...nextauth]/route.ts", "kb/status/route.ts", "cron/bills/route.ts"]);
// The scheduled job has no session: it must check its secret before doing anything.
const HANDLER = /export (?:async function|const) (?:GET|POST|PUT|PATCH|DELETE)\b/g;
const API_CHECK = /await denyApi\(|await requireFinanceUser\(|!access\.isAdmin/;

const api = join(root, "api");
assert.match(readFileSync(join(api, "cron/bills/route.ts"), "utf8"), /if \(!fromCron\(req\)\) return [^\n]*401/);
let handlers = 0;
for (const file of find(api, "route.ts")) {
  if (PUBLIC_API.has(file)) continue;
  const parts = readFileSync(join(api, file), "utf8").split(HANDLER).slice(1);
  assert.ok(parts.length > 0, `api/${file}: nenhum handler reconhecido`);
  for (const body of parts) {
    assert.match(body, API_CHECK, `api/${file}: handler sem checagem de permissão no servidor`);
    handlers++;
  }
}
assert.ok(handlers >= 20, `esperava encontrar os handlers da API, achei ${handlers}`);

const pages = join(root, "(app)");
for (const file of find(pages, "page.tsx")) {
  const src = readFileSync(join(pages, file), "utf8");
  const body = src.slice(src.indexOf("export default"));
  assert.match(body, /await canOpenPage\(|!can\(access, "home"\)|!access\.isAdmin/, `${file}: página sem checagem no servidor`);
}

const settings = readFileSync(join(pages, "configuracoes", "page.tsx"), "utf8");
const actions = settings.split('"use server";').slice(1);
assert.ok(actions.length > 0);
for (const body of actions) {
  assert.match(body.trimStart(), /^(const session = )?await requireSettings\(\);/, "server action de Configurações sem requireSettings()");
}

console.log("api-guards: ok");
