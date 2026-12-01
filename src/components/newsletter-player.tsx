"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BentoCard, SectionHeader } from "@/components/ui";
import { decodeEntities } from "@/lib/email-view";
import {
  classifyNewsletterGroup,
  normalizeNewsletterText,
  type NewsletterCategory,
  type NewsletterItem,
} from "@/lib/newsletter";
import { speakPtBr, stopSpeaking } from "@/lib/voice";

type CategorizedGroup = {
  category: NewsletterCategory;
  items: NewsletterItem[];
};

export default function NewsletterPlayer({
  items,
  rules = [],
  mode = "full",
}: {
  items: NewsletterItem[];
  rules?: string[];
  mode?: "compact" | "full";
}) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeKind, setActiveKind] = useState<"full" | "summary" | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [loadingKind, setLoadingKind] = useState<"full" | "summary" | null>(null);
  const [playingQueueKey, setPlayingQueueKey] = useState<string | null>(null);
  const [bodies, setBodies] = useState<Record<string, string>>({});
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [onlyUnlistened, setOnlyUnlistened] = useState(false);
  const [listenedIds, setListenedIds] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  // Rule management state (full mode)
  const [ruleList, setRuleList] = useState<string[]>(rules);
  const [newRule, setNewRule] = useState("");
  const [savingRules, setSavingRules] = useState(false);

  const cancelledRef = useRef(false);

  useEffect(() => {
    setRuleList(rules);
  }, [rules]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("myview:listened-newsletters");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setListenedIds(parsed as Record<string, boolean>);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistListened = (next: Record<string, boolean>) => {
    try {
      // Keep last 200 entries to prevent unbounded growth
      const entries = Object.entries(next).filter(([, v]) => v).slice(-200);
      localStorage.setItem("myview:listened-newsletters", JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // ignore storage errors
    }
  };

  const markListened = (id: string) => {
    setListenedIds((prev) => {
      if (prev[id]) return prev;
      const next = { ...prev, [id]: true };
      persistListened(next);
      return next;
    });
  };

  const toggleListened = (id: string) => {
    setListenedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next[id]) delete next[id];
      persistListened(next);
      return next;
    });
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const categorizedGroups = useMemo<CategorizedGroup[]>(() => {
    const map = new Map<string, CategorizedGroup>();

    // Seed configured core categories so both "IA" and "Geo Político" always appear as separate lanes when monitored.
    const normRules = ruleList.map((r) => normalizeNewsletterText(r));
    if (normRules.some((r) => r.includes("noticias de ia") || r.includes("resumo diario de ia"))) {
      map.set("ia", {
        category: {
          id: "ia",
          label: "Resumo Diário de Notícias de IA",
          shortLabel: "IA",
          chip: "chip-blue",
        },
        items: [],
      });
    }
    if (normRules.some((r) => r.includes("geopolitic") || r.includes("geo politic"))) {
      map.set("geopolitica", {
        category: {
          id: "geopolitica",
          label: "Resumo Geo Político",
          shortLabel: "Geo Político",
          chip: "chip-violet",
        },
        items: [],
      });
    }

    for (const item of items) {
      const cat = classifyNewsletterGroup(item, ruleList);
      const existing = map.get(cat.id);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(cat.id, { category: cat, items: [item] });
      }
    }

    return [...map.values()];
  }, [items, ruleList]);

  // In compact mode (Home), pick the newest item from each category first (round-robin) so both IA and Geo Político show up.
  const compactItems = useMemo(() => {
    if (mode !== "compact") return [];
    const queues = categorizedGroups.filter((g) => g.items.length > 0).map((g) => ({ cat: g.category, list: g.items }));
    const out: { item: NewsletterItem; category: NewsletterCategory }[] = [];
    let round = 0;
    while (out.length < 4) {
      let added = false;
      for (const q of queues) {
        if (q.list[round] && out.length < 4) {
          out.push({ item: q.list[round], category: q.cat });
          added = true;
        }
      }
      if (!added) break;
      round += 1;
    }
    return out;
  }, [mode, categorizedGroups]);

  const stopAll = () => {
    cancelledRef.current = true;
    stopSpeaking();
    setActiveId(null);
    setActiveKind(null);
    setLoadingId(null);
    setLoadingKind(null);
    setPlayingQueueKey(null);
  };

  const fetchFullText = async (item: NewsletterItem): Promise<string> => {
    if (bodies[item.id]) return bodies[item.id];
    const res = await fetch("/api/emails/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "body", messageId: item.id }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; text?: string; error?: string };
    if (!res.ok || !j.ok) throw new Error(j.error ?? `Erro ${res.status}`);
    const text = (j.text ?? "").trim() || decodeEntities(item.snippet);
    setBodies((prev) => ({ ...prev, [item.id]: text }));
    return text;
  };

  const fetchSummary = async (item: NewsletterItem): Promise<string> => {
    if (summaries[item.id]) return summaries[item.id];
    const res = await fetch("/api/emails/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "summary", messageId: item.id, subject: item.subject }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; summary?: string; text?: string; error?: string };
    if (!res.ok || !j.ok || !j.summary) throw new Error(j.error ?? `Erro ${res.status}`);
    setSummaries((prev) => ({ ...prev, [item.id]: j.summary! }));
    if (j.text) setBodies((prev) => ({ ...prev, [item.id]: j.text! }));
    return j.summary;
  };

  const playOne = async (item: NewsletterItem, kind: "full" | "summary") => {
    if (activeId === item.id && activeKind === kind) {
      stopAll();
      return;
    }
    stopAll();
    cancelledRef.current = false;
    setError(null);
    setLoadingId(item.id);
    setLoadingKind(kind);

    try {
      const content = kind === "summary" ? await fetchSummary(item) : await fetchFullText(item);
      if (cancelledRef.current) return;
      const script = kind === "summary"
        ? `Resumo rápido de ${item.subject}. ${content}`
        : `${item.subject}. ${content}`;

      setActiveId(item.id);
      setActiveKind(kind);
      speakPtBr(script, {
        title: kind === "summary" ? `Resumo · ${item.subject}` : item.subject,
        onReady: () => {
          if (!cancelledRef.current) {
            setLoadingId(null);
            setLoadingKind(null);
          }
        },
        onEnd: () => {
          if (!cancelledRef.current) {
            markListened(item.id);
            setActiveId(null);
            setActiveKind(null);
            setLoadingId(null);
            setLoadingKind(null);
          }
        },
      });
    } catch (err) {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : "Falha ao carregar áudio.");
        setLoadingId(null);
        setLoadingKind(null);
      }
    }
  };

  const playQueueSequential = async (queueKey: string, list: NewsletterItem[]) => {
    if (playingQueueKey === queueKey) {
      stopAll();
      return;
    }
    if (list.length === 0) return;

    stopAll();
    cancelledRef.current = false;
    setError(null);
    setPlayingQueueKey(queueKey);

    const runIndex = async (idx: number) => {
      if (cancelledRef.current || idx >= list.length) {
        if (!cancelledRef.current) {
          setPlayingQueueKey(null);
          setActiveId(null);
          setActiveKind(null);
          setLoadingId(null);
          setLoadingKind(null);
        }
        return;
      }
      const item = list[idx];
      setLoadingId(item.id);
      setLoadingKind("full");
      try {
        const text = await fetchFullText(item);
        if (cancelledRef.current) return;
        setActiveId(item.id);
        setActiveKind("full");
        speakPtBr(`${item.subject}. ${text}`, {
          title: item.subject,
          onReady: () => {
            if (!cancelledRef.current) {
              setLoadingId(null);
              setLoadingKind(null);
            }
          },
          onEnd: () => {
            if (!cancelledRef.current) {
              markListened(item.id);
              void runIndex(idx + 1);
            }
          },
        });
      } catch (err) {
        if (!cancelledRef.current) {
          setError(err instanceof Error ? err.message : "Falha ao reproduzir fila.");
          setPlayingQueueKey(null);
          setLoadingId(null);
          setLoadingKind(null);
        }
      }
    };

    void runIndex(0);
  };

  const saveRules = async (next: string[]) => {
    setSavingRules(true);
    setError(null);
    try {
      const res = await fetch("/api/emails/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rules", rules: next }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; rules?: string[]; error?: string };
      if (!res.ok || !j.ok) throw new Error(j.error ?? `Erro ${res.status}`);
      setRuleList(j.rules ?? next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar filtros.");
    } finally {
      setSavingRules(false);
    }
  };

  const addRule = (e: React.FormEvent) => {
    e.preventDefault();
    const val = newRule.trim();
    if (!val) return;
    setNewRule("");
    void saveRules([...ruleList, val]);
  };

  const removeRule = (target: string) => {
    void saveRules(ruleList.filter((r) => r !== target));
  };

  const renderNewsletterRow = (item: NewsletterItem, badgeCategory?: NewsletterCategory) => {
    const isPlayingFull = activeId === item.id && activeKind === "full";
    const isPlayingSummary = activeId === item.id && activeKind === "summary";
    const isLoadingFull = loadingId === item.id && loadingKind === "full";
    const isLoadingSummary = loadingId === item.id && loadingKind === "summary";
    const isListened = Boolean(listenedIds[item.id]);
    const summaryText = summaries[item.id];
    const bodyText = bodies[item.id];

    return (
      <li
        key={item.id}
        className={`kpi-tile flex flex-col gap-2.5 p-3.5 ${
          activeId === item.id ? "border-primary bg-primary-soft/35" : isListened ? "opacity-75" : ""
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
              {item.unread && !isListened && <span className="live-dot" title="Não lido" aria-label="Não lido" />}
              {badgeCategory && (
                <span className={`chip ${badgeCategory.chip} px-2 py-0 text-[10px]`}>
                  {badgeCategory.shortLabel}
                </span>
              )}
              {isListened && (
                <span className="chip chip-green px-2 py-0 text-[10px]">Ouvida ✓</span>
              )}
              <span className="truncate font-medium text-ink">{item.sender}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] tabular-nums">{item.when}</span>
            </div>
            <h3 className="m-0 mt-1 font-display text-sm font-semibold text-ink sm:text-base">
              {item.subject}
            </h3>
            {mode === "full" && item.snippet && (
              <p className="m-0 mt-1 line-clamp-2 text-xs text-mute">{decodeEntities(item.snippet)}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void playOne(item, "full")}
              disabled={isLoadingFull}
              className={`btn spring-btn min-h-9 px-3 py-1 text-xs ${
                isPlayingFull ? "border-primary bg-primary-soft text-primary-ink" : "btn-primary"
              }`}
            >
              {isLoadingFull ? "⏳ Carregando…" : isPlayingFull ? "⏹ Parar" : "🔊 Ouvir completo"}
            </button>
            <button
              type="button"
              onClick={() => void playOne(item, "summary")}
              disabled={isLoadingSummary}
              className={`btn spring-btn min-h-9 px-3 py-1 text-xs ${
                isPlayingSummary ? "border-primary bg-primary-soft text-primary-ink" : ""
              }`}
            >
              {isLoadingSummary ? "⏳ Resumindo…" : isPlayingSummary ? "⏹ Parar" : "✨ Resumo 30s"}
            </button>
            <button
              type="button"
              onClick={() => toggleListened(item.id)}
              title={isListened ? "Desmarcar como ouvida" : "Marcar como já ouvida"}
              className={`btn spring-btn min-h-9 px-2.5 py-1 text-xs ${
                isListened ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300" : ""
              }`}
            >
              {isListened ? "✓ Ouvida" : "Marcar ouvida"}
            </button>
            {bodyText && (
              <button
                type="button"
                onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                className="btn spring-btn min-h-9 px-2.5 py-1 text-xs"
              >
                {expandedId === item.id ? "Ocultar texto" : "Ler texto"}
              </button>
            )}
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn spring-btn min-h-9 px-2.5 py-1 text-xs no-underline"
            >
              Gmail
            </a>
          </div>
        </div>

        {summaryText && (
          <div className="rounded-xl border border-line bg-card px-3 py-2.5 text-xs leading-relaxed text-ink">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">
              [ Resumo rápido IA ]
            </span>
            <p className="m-0 mt-1">{summaryText}</p>
          </div>
        )}

        {expandedId === item.id && bodyText && (
          <div className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-card px-3 py-2.5 text-xs leading-relaxed text-mute">
            {bodyText}
          </div>
        )}
      </li>
    );
  };

  // Compact mode (Home)
  if (mode === "compact") {
    const compactList = compactItems.map((x) => x.item);
    return (
      <BentoCard className="flex flex-col gap-4">
        <SectionHeader
          title="Newsletters em áudio"
          subtitle="Seus resumos diários (IA, Geopolítica e outros) prontos para ouvir."
          action={
            <div className="flex flex-wrap items-center gap-2">
              {compactList.length > 0 && (
                <button
                  type="button"
                  onClick={() => void playQueueSequential("compact", compactList)}
                  className={`btn spring-btn min-h-9 px-3 py-1 text-xs ${
                    playingQueueKey === "compact" ? "border-primary bg-primary-soft text-primary-ink" : "btn-primary"
                  }`}
                >
                  {playingQueueKey === "compact" ? "⏹ Parar fila" : `▶ Ouvir todos (${compactList.length})`}
                </button>
              )}
              <Link href="/newsletters" className="btn spring-btn min-h-9 px-3 py-1 text-xs no-underline">
                Ver separados (14d)
              </Link>
            </div>
          }
        />

        {error && (
          <div role="alert" className="chip-red flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="btn min-h-7 px-2 py-0.5 text-[11px]">
              Fechar
            </button>
          </div>
        )}

        {compactItems.length === 0 ? (
          <p className="m-0 text-sm text-mute">
            Nenhuma newsletter encontrada nos últimos 14 dias para os termos atuais.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {compactItems.map(({ item, category }) => renderNewsletterRow(item, category))}
          </ul>
        )}
      </BentoCard>
    );
  }

  // Full mode (/newsletters) with separated category views & filter tabs
  const filteredGroups = categorizedGroups.map((g) => ({
    ...g,
    items: onlyUnlistened ? g.items.filter((it) => !listenedIds[it.id]) : g.items,
  }));

  const visibleGroups =
    selectedGroup === "all"
      ? filteredGroups
      : filteredGroups.filter((g) => g.category.id === selectedGroup);

  const visibleAllItems = filteredGroups.flatMap((g) => g.items);

  return (
    <div className="flex flex-col gap-5">
      {/* Barra de abas por categoria */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-3 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Categorias de newsletter">
          <button
            type="button"
            role="tab"
            aria-selected={selectedGroup === "all"}
            onClick={() => setSelectedGroup("all")}
            className={`spring-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedGroup === "all"
                ? "border-primary bg-primary text-white"
                : "border-line bg-bg text-mute hover:border-line-strong hover:text-ink"
            }`}
          >
            <span>Visão separada</span>
            <span className="opacity-80 tabular-nums">({visibleAllItems.length})</span>
          </button>

          {filteredGroups.map((g) => {
            const active = selectedGroup === g.category.id;
            return (
              <button
                key={g.category.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedGroup(g.category.id)}
                className={`spring-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-primary bg-primary-soft text-primary-ink"
                    : "border-line bg-bg text-mute hover:border-line-strong hover:text-ink"
                }`}
              >
                <span>{g.category.label}</span>
                <span className={`chip ${g.category.chip} min-w-5 justify-center px-1.5 py-0 text-[10px] tabular-nums`}>
                  {g.items.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyUnlistened((prev) => !prev)}
            aria-pressed={onlyUnlistened}
            className={`btn spring-btn min-h-9 px-3 py-1 text-xs ${
              onlyUnlistened ? "border-primary bg-primary-soft text-primary-ink" : ""
            }`}
          >
            {onlyUnlistened ? "✓ Só não ouvidas" : "Só não ouvidas"}
          </button>

          {visibleAllItems.length > 0 && (
            <button
              type="button"
              onClick={() => void playQueueSequential("all", visibleAllItems)}
              className={`btn spring-btn min-h-9 px-3 py-1 text-xs ${
                playingQueueKey === "all" ? "border-primary bg-primary-soft text-primary-ink" : "btn-primary"
              }`}
            >
              {playingQueueKey === "all" ? "⏹ Parar fila geral" : `▶ Ouvir todos (${visibleAllItems.length})`}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="chip-red flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="btn min-h-7 px-2 py-0.5 text-[11px]">
            Fechar
          </button>
        </div>
      )}

      {/* Visão separada por categoria */}
      {visibleGroups.length === 0 ? (
        <BentoCard className="p-6">
          <p className="m-0 text-sm text-mute">
            Nenhuma newsletter encontrada nos últimos 14 dias para os termos atuais.
          </p>
        </BentoCard>
      ) : (
        <div className="flex flex-col gap-5">
          {visibleGroups.map((group) => {
            const queueKey = `group:${group.category.id}`;
            const isPlayingThisGroup = playingQueueKey === queueKey;

            return (
              <BentoCard key={group.category.id} className="kb-card-enter flex flex-col gap-4">
                <SectionHeader
                  title={group.category.label}
                  subtitle={
                    group.items.length > 0
                      ? `${group.items.length} ${group.items.length === 1 ? "edição encontrada" : "edições encontradas"} nos últimos 14 dias.`
                      : "Nenhuma edição encontrada nos últimos 14 dias para esta categoria."
                  }
                  action={
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`chip ${group.category.chip} tabular-nums`}>
                        {group.items.length} {group.items.length === 1 ? "e-mail" : "e-mails"}
                      </span>
                      {group.items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void playQueueSequential(queueKey, group.items)}
                          className={`btn spring-btn min-h-9 px-3 py-1 text-xs ${
                            isPlayingThisGroup ? "border-primary bg-primary-soft text-primary-ink" : "btn-primary"
                          }`}
                        >
                          {isPlayingThisGroup ? "⏹ Parar categoria" : `▶ Ouvir ${group.category.shortLabel} (${group.items.length})`}
                        </button>
                      )}
                    </div>
                  }
                />

                {group.items.length > 0 && (
                  <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                    {group.items.map((item) => renderNewsletterRow(item))}
                  </ul>
                )}
              </BentoCard>
            );
          })}
        </div>
      )}

      <BentoCard className="flex flex-col gap-3">
        <SectionHeader
          title="E-mails monitorados como Newsletter"
          subtitle="Qualquer e-mail cujo assunto ou remetente contenha um destes termos aparece aqui e na Home."
        />
        <div className="flex flex-wrap gap-2">
          {ruleList.map((rule) => (
            <span key={rule} className="chip chip-blue inline-flex items-center gap-1.5">
              <span>{rule}</span>
              <button
                type="button"
                disabled={savingRules}
                onClick={() => removeRule(rule)}
                aria-label={`Remover ${rule}`}
                className="cursor-pointer border-0 bg-transparent p-0 text-xs font-bold text-current opacity-70 hover:opacity-100"
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <form onSubmit={addRule} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newRule}
            onChange={(e) => setNewRule(e.target.value)}
            placeholder="Ex.: resumo diario de noticias de ia, morning brew, newsletter@..."
            className="min-h-10 w-full min-w-0 flex-1 rounded-xl border border-line-strong bg-bg px-3 text-sm text-ink sm:w-auto sm:min-w-[240px]"
          />
          <button type="submit" disabled={savingRules || !newRule.trim()} className="btn btn-primary spring-btn min-h-10 text-sm disabled:opacity-60">
            {savingRules ? "Salvando…" : "+ Adicionar"}
          </button>
        </form>
      </BentoCard>
    </div>
  );
}
