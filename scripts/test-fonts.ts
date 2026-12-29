// The build must not depend on downloading fonts: they are committed next to the layout.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync("src/app/layout.tsx", "utf8");
assert.ok(!layout.includes("next/font/google"));
const files = [...layout.matchAll(/src: "\.\/(fonts\/[\w-]+\.woff2)"/g)].map((m) => m[1]);
assert.equal(files.length, 3);
for (const f of files) assert.equal(readFileSync(`src/app/${f}`).subarray(0, 4).toString(), "wOF2", f);
console.log("fonts: ok");
