// Made-up boletos for the tests: a line with valid check digits, inside a minimal PDF.
const mod10 = (s) => {
  const sum = [...s].reverse().reduce((acc, c, i) => {
    const v = Number(c) * (i % 2 === 0 ? 2 : 1);
    return acc + (v > 9 ? v - 9 : v);
  }, 0);
  return (10 - (sum % 10)) % 10;
};
const rest11 = (s) => [...s].reverse().reduce((acc, c, i) => acc + Number(c) * (2 + (i % 8)), 0) % 11;

// due: "YYYY-MM-DD" from 2025-02-22 on, or null for a boleto without due date.
export function boletoLine(cents, due) {
  const factor = due ? (Date.parse(due) - Date.UTC(1997, 9, 7)) / 86_400_000 - 9000 : 0;
  const free = "1234567890123456789012345";
  const tail = String(factor).padStart(4, "0") + String(cents).padStart(10, "0");
  const check = 11 - rest11("0019" + tail + free);
  const field = (s) => s + mod10(s);
  const f1 = field("0019" + free.slice(0, 5));
  const f2 = field(free.slice(5, 15));
  const f3 = field(free.slice(15));
  return `${f1.slice(0, 5)}.${f1.slice(5)} ${f2.slice(0, 5)}.${f2.slice(5)} ${f3.slice(0, 5)}.${f3.slice(5)} ${check > 9 ? 1 : check} ${tail}`;
}

export function pdfWith(lines) {
  const content = `BT /F1 10 Tf 40 700 Td ${lines.map((l) => `(${l}) Tj 0 -14 Td`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}
