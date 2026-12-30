import assert from "node:assert/strict";
import { isPublicPath } from "../src/lib/public-paths.ts";

for (const p of ["/", "/landing", "/login", "/privacidade", "/termos", "/api/kb/status", "/api/cron/bills"]) {
  assert.equal(isPublicPath(p), true, p);
}
for (const p of ["/landing-interna", "/financeiro", "/emails", "/admin", "/api/drive", "/api/kb", "/conhecimento/kes"]) {
  assert.equal(isPublicPath(p), false, p);
}

console.log("public-paths: ok");
