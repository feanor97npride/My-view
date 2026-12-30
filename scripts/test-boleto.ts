// Run: npx tsx scripts/test-boleto.ts
import assert from "node:assert/strict";
import { boletoLine, pdfWith } from "../e2e/boleto-sample.mjs";
import { findBoleto } from "../src/lib/boleto";
import { readBoletoPdf } from "../src/lib/boleto-pdf";

async function main() {
  const now = new Date("2026-12-29T12:00:00Z");

  // A published example line (factor 3737, before the 2025 restart); spacing does not matter
  const known = "00190.50095 40144.816069 06809.350314 3 37370000000100";
  assert.equal(findBoleto(known, new Date("2007-12-01"))?.amountCents, 100);
  assert.equal(findBoleto(known, new Date("2007-12-01"))?.date, "2007-12-31");
  assert.equal(findBoleto(known.replace(/[. ]/g, ""), new Date("2007-12-01"))?.amountCents, 100);

  const line = boletoLine(123456, "2027-01-05");
  assert.deepEqual(findBoleto(`Pedido 99887766\nPague até o dia: ${line}\nobrigado`, now), { amountCents: 123456, date: "2027-01-05" });
  assert.deepEqual(findBoleto(boletoLine(5000, null), now), { amountCents: 5000, date: null });
  assert.deepEqual(findBoleto(boletoLine(0, "2027-01-05"), now), { amountCents: null, date: "2027-01-05" });
  // One wrong digit fails the check digits
  assert.equal(findBoleto(line.slice(0, -1) + ((Number(line.slice(-1)) + 1) % 10), now), null);
  assert.equal(findBoleto(line.replace("0019", "0029"), now), null);

  // Utility bill: 48 digits, amount only
  const utility = "836200000005 667800481000 180975657313 001589636081";
  assert.deepEqual(findBoleto(utility, now), { amountCents: 6678, date: null });
  assert.equal(findBoleto(utility.replace("667800", "667900"), now), null);

  assert.equal(findBoleto("CNPJ 12.345.678/0001-90, total R$ 10,00", now), null);

  assert.deepEqual(await readBoletoPdf(pdfWith(["Banco Exemplo", line]), now), { status: "found", amountCents: 123456, date: "2027-01-05" });
  assert.deepEqual(await readBoletoPdf(pdfWith(["Sem boleto"]), now), { status: "none" });
  assert.deepEqual(await readBoletoPdf(Buffer.from("isto não é um PDF"), now), { status: "none" });

  console.log("boleto: ok");
}

void main();
