// npm test: runs every scripts/test-*.ts, a few at a time, and fails if any of them fails.
import { execFile } from "node:child_process";
import { readdirSync } from "node:fs";

const queue = readdirSync("scripts").filter((f) => /^test-.*\.ts$/.test(f)).sort();
const total = queue.length;
let failed = 0;
const worker = async () => {
  for (let f = queue.shift(); f; f = queue.shift()) {
    await new Promise((done) => {
      execFile(process.execPath, ["--import", "tsx", `scripts/${f}`], { timeout: 60_000 }, (err, out, errOut) => {
        if (err) failed++;
        console.log(`${err ? "✗" : "✓"} ${f}${err ? `\n${out}${errOut}` : ""}`);
        done();
      });
    });
  }
};
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(failed ? `${failed} de ${total} falharam` : `${total} testes ok`);
process.exit(failed || !total ? 1 : 0);
