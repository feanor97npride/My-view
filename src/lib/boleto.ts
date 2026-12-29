// Amount and due date from the "linha digitável" printed on a boleto. Every check digit must match,
// so other long numbers in the file are not mistaken for one.
export type Boleto = { amountCents: number | null; date: string | null };

// Bank boletos: 47 digits. Utility and tax bills ("arrecadação"): 48 digits, starting with 8.
const BANK = /\d{5}[.\s]?\d{5}\s*\d{5}[.\s]?\d{6}\s*\d{5}[.\s]?\d{6}\s*\d\s*\d{14}/g;
const UTILITY = /8\d{10}[\s-]*\d[\s.]*\d{11}[\s-]*\d[\s.]*\d{11}[\s-]*\d[\s.]*\d{11}[\s-]*\d/g;

const digitsOf = (s: string) => [...s].map(Number);

function mod10(s: string): number {
  const sum = digitsOf(s).reverse().reduce((acc, d, i) => {
    const v = i % 2 === 0 ? d * 2 : d;
    return acc + (v > 9 ? v - 9 : v);
  }, 0);
  return (10 - (sum % 10)) % 10;
}

// Remainder of the sum with weights 2..9 from the right.
const rest11 = (s: string) => digitsOf(s).reverse().reduce((acc, d, i) => acc + d * (2 + (i % 8)), 0) % 11;

const DAY = 86_400_000;

// The 4-digit due factor counts days from 1997-10-07 and went back to 1000 on 2025-02-22.
// Of the two dates it can mean, the one nearer to today.
function dueFromFactor(factor: number, now: Date): string | null {
  if (factor < 1000) return null;
  const first = Date.UTC(1997, 9, 7) + factor * DAY;
  const [near] = [first, first + 9000 * DAY].sort((a, b) => Math.abs(a - now.getTime()) - Math.abs(b - now.getTime()));
  return new Date(near).toISOString().slice(0, 10);
}

function bankBoleto(line: string, now: Date): Boleto | null {
  const fields = [line.slice(0, 10), line.slice(10, 21), line.slice(21, 32)];
  if (fields.some((f) => mod10(f.slice(0, -1)) !== Number(f.slice(-1)))) return null;
  const tail = line.slice(33); // due factor (4) + amount (10)
  const barcode = line.slice(0, 4) + tail + line.slice(4, 9) + line.slice(10, 20) + line.slice(21, 31);
  const check = 11 - rest11(barcode);
  if ((check > 9 ? 1 : check) !== Number(line[32])) return null;
  return { amountCents: Number(tail.slice(4)) || null, date: dueFromFactor(Number(tail.slice(0, 4)), now) };
}

function utilityBoleto(line: string): Boleto | null {
  const kind = line[2]; // 6, 7 use modulo 10; 8, 9 modulo 11. Only 6 and 8 carry an amount in reais.
  if (!/[6-9]/.test(kind)) return null;
  const blocks = [0, 12, 24, 36].map((i) => line.slice(i, i + 12));
  const checkOf = (s: string) => {
    if (kind === "6" || kind === "7") return mod10(s);
    const r = rest11(s);
    return r < 2 ? 0 : r === 10 ? 1 : 11 - r;
  };
  if (blocks.some((b) => checkOf(b.slice(0, 11)) !== Number(b[11]))) return null;
  const barcode = blocks.map((b) => b.slice(0, 11)).join("");
  const amount = kind === "6" || kind === "8" ? Number(barcode.slice(4, 15)) : 0;
  return { amountCents: amount || null, date: null }; // the due date has no fixed place in these
}

export function findBoleto(text: string, now = new Date()): Boleto | null {
  for (const [pattern, read] of [
    [BANK, bankBoleto],
    [UTILITY, (line: string) => utilityBoleto(line)],
  ] as const) {
    for (const m of text.matchAll(pattern)) {
      const found = read(m[0].replace(/\D/g, ""), now);
      if (found) return found;
    }
  }
  return null;
}
