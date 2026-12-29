import { extractText, getDocumentProxy } from "unpdf";
import { findBoleto, type Boleto } from "./boleto";

const MAX_PAGES = 6;

// "locked": the PDF asks for a password. "none": no readable boleto line (scanned images have no text).
export type BoletoRead = ({ status: "found" } & Boleto) | { status: "locked" | "none" };

export async function readBoletoPdf(file: Uint8Array, now = new Date()): Promise<BoletoRead> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(file));
    const { text } = await extractText(pdf, { mergePages: false });
    const found = findBoleto(text.slice(0, MAX_PAGES).join("\n"), now);
    await pdf.cleanup();
    return found ? { status: "found", ...found } : { status: "none" };
  } catch (e) {
    return { status: e instanceof Error && e.name === "PasswordException" ? "locked" : "none" };
  }
}
