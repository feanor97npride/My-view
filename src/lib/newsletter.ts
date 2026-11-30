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

/**
 * Builds a Gmail search query that finds all messages matching any configured
 * newsletter term (subject or sender) within the last 14 days, regardless of
 * inbox pagination or archive status.
 */
export function buildNewsletterGmailQuery(rules: readonly string[]): string | null {
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const raw of rules) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const safe = trimmed.replace(/"/g, "").slice(0, 80);
    const norm = normalizeNewsletterText(safe);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    // Include both raw and accent-free/normalized variants if they differ? Gmail is accent-insensitive,
    // so quoting the phrase matches both accented and unaccented subjects/senders.
    if (safe.includes("@") || (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(safe) && !safe.includes(" "))) {
      parts.push(`from:${safe}`);
    } else {
      parts.push(`"${safe}"`);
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
