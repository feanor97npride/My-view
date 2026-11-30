export const DEFAULT_NEWSLETTER_RULES: string[] = [
  "resumo diario de noticias de ia",
  "resumo geopolitico",
  "resumo geo politico",
];

export function normalizeNewsletterText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-–—_:;,/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesNewsletter(
  item: { sender: string; subject: string },
  rules: readonly string[],
): boolean {
  if (rules.length === 0) return false;
  const hay = normalizeNewsletterText(`${item.sender} ${item.subject}`);
  return rules.some((r) => {
    const clean = normalizeNewsletterText(r);
    return clean.length > 0 && hay.includes(clean);
  });
}

const PT_ACCENT_VARIANTS: Record<string, string> = {
  diario: "diário",
  diaria: "diária",
  noticias: "notícias",
  noticia: "notícia",
  politico: "político",
  politica: "política",
  geopolitico: "geopolítico",
  geopolitica: "geopolítica",
  economico: "econômico",
  economia: "economia",
  relatorio: "relatório",
  analise: "análise",
  estrategico: "estratégico",
  resumo: "resumo",
  tecnologia: "tecnologia",
  mercado: "mercado",
  financas: "finanças",
  negocios: "negócios",
  juridico: "jurídico",
  saude: "saúde",
  educacao: "educação",
  inovacao: "inovação",
};

const STOP_WORDS = new Set(["de", "da", "do", "das", "dos", "e", "em", "no", "na", "para", "por", "com", "os", "as"]);

function withPtAccents(phrase: string): string {
  return phrase
    .split(/\s+/)
    .map((w) => PT_ACCENT_VARIANTS[w.toLowerCase()] ?? w)
    .join(" ");
}

/**
 * Builds a Gmail search query that finds all messages matching any configured
 * newsletter term (subject or sender) within the last 14 days, regardless of
 * inbox pagination, archive status, or Portuguese accents.
 */
export function buildNewsletterGmailQuery(rules: readonly string[]): string | null {
  const parts: string[] = [];
  const seen = new Set<string>();
  const addPart = (clause: string) => {
    const key = clause.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      parts.push(clause);
    }
  };

  for (const raw of rules) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const safe = trimmed.replace(/"/g, "").slice(0, 80);
    const norm = normalizeNewsletterText(safe);
    if (!norm) continue;

    if (safe.includes("@") || (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(safe) && !safe.includes(" "))) {
      addPart(`from:${safe}`);
      continue;
    }

    // 1. Exact phrase as typed
    addPart(`"${safe}"`);

    // 2. Portuguese accented variant (Gmail quoted phrases are accent-sensitive!)
    const accented = withPtAccents(norm);
    if (accented !== safe.toLowerCase()) {
      addPart(`"${accented}"`);
    }

    // 3. Accent-free subject fallback using words unlikely to carry accents,
    //    so any Portuguese accent mismatch is still caught and then filtered locally by matchesNewsletter().
    const words = norm.split(" ").filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
    const accentFreeWords = words.filter((w) => !(w in PT_ACCENT_VARIANTS) || PT_ACCENT_VARIANTS[w] === w);
    if (accentFreeWords.length >= 2) {
      addPart(`subject:(${accentFreeWords.slice(0, 4).join(" ")})`);
    }
  }
  if (parts.length === 0) return null;
  return `newer_than:14d (${parts.join(" OR ")})`;
}

export type NewsletterCategory = {
  id: string;
  label: string;
  shortLabel: string;
  chip: string;
};

export function classifyNewsletterGroup(
  item: { sender: string; subject: string },
  rules: readonly string[],
): NewsletterCategory {
  const hay = normalizeNewsletterText(`${item.sender} ${item.subject}`);

  if (hay.includes("noticias de ia") || hay.includes("resumo diario de ia")) {
    return {
      id: "ia",
      label: "Resumo Diário de Notícias de IA",
      shortLabel: "IA",
      chip: "chip-blue",
    };
  }

  if (hay.includes("geopolitic") || hay.includes("geo politic")) {
    return {
      id: "geopolitica",
      label: "Resumo Geo Político",
      shortLabel: "Geo Político",
      chip: "chip-violet",
    };
  }

  for (const r of rules) {
    const clean = normalizeNewsletterText(r);
    if (!clean) continue;
    if (hay.includes(clean)) {
      const trimmed = r.trim();
      const label = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
      return {
        id: `rule:${clean}`,
        label,
        shortLabel: label.length > 18 ? `${label.slice(0, 17)}…` : label,
        chip: "chip-teal",
      };
    }
  }

  return {
    id: "outros",
    label: "Outras Newsletters",
    shortLabel: "Outros",
    chip: "chip-slate",
  };
}

export type NewsletterItem = {
  id: string;
  threadId: string;
  sender: string;
  subject: string;
  snippet: string;
  receivedAt: string;
  when: string;
  unread: boolean;
  url: string;
};
