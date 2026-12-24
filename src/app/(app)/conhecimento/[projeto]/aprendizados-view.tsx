"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatedNumber, Reveal, SpotlightCard } from "@/components/mva-motion";
import { BentoCard, SectionHeader } from "@/components/ui";
import {
  FASES_SUGERIDAS,
  IMPACTOS,
  TEMAS_SUGERIDOS,
  TIPOS,
  type Entrada,
  type Impacto,
  type Licao,
  type Semana,
  type Tipo,
} from "@/lib/kb-model";

const TIPO_CHIP: Record<Tipo, string> = {
  decisao: "chip-blue",
  "mudanca-rota": "chip-violet",
  retrabalho: "chip-amber",
  erro: "chip-red",
  risco: "chip-pink",
  "boa-pratica": "chip-green",
};

const IMPACTO_CHIP: Record<Impacto, string> = {
  alto: "chip-red",
  medio: "chip-amber",
  baixo: "chip-green",
};

const IMPACTO_ACCENT: Record<Impacto, string> = {
  alto: "var(--red-fg)",
  medio: "var(--amber-fg)",
  baixo: "var(--green-fg)",
};

function normText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function formatBrDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export default function AprendizadosView({
  entradas,
  semanas,
  top3,
}: {
  entradas: Entrada[];
  semanas: Semana[];
  top3: Licao[];
}) {
  const [q, setQ] = useState("");
  const [tema, setTema] = useState("");
  const [fase, setFase] = useState("");
  const [impacto, setImpacto] = useState("");
  const [tipo, setTipo] = useState("");
  const [viewMode, setViewMode] = useState<"timeline" | "cards">("timeline");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Read initial filters from URL query string on mount.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setQ(sp.get("q") ?? "");
    setTema(sp.get("tema") ?? "");
    setFase(sp.get("fase") ?? "");
    setImpacto(sp.get("impacto") ?? "");
    setTipo(sp.get("tipo") ?? "");
    setHydrated(true);
  }, []);

  // Keep URL query parameters synchronized without triggering navigation.
  useEffect(() => {
    if (!hydrated) return;
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (tema) sp.set("tema", tema);
    if (fase) sp.set("fase", fase);
    if (impacto) sp.set("impacto", impacto);
    if (tipo) sp.set("tipo", tipo);
    const qs = sp.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [hydrated, q, tema, fase, impacto, tipo]);

  const titleById = useMemo(() => new Map(entradas.map((e) => [e.id, e.titulo])), [entradas]);

  const temasDisponiveis = useMemo(() => {
    const set = new Set<string>([...TEMAS_SUGERIDOS, ...entradas.map((e) => e.tema)]);
    return [...set];
  }, [entradas]);

  const fasesDisponiveis = useMemo(() => {
    const set = new Set<string>([...FASES_SUGERIDAS, ...entradas.map((e) => e.fase)]);
    return [...set];
  }, [entradas]);

  const activeFilterCount = [q.trim(), tema, fase, impacto, tipo].filter(Boolean).length;
  const hasFilter = activeFilterCount > 0;

  const filtradas = useMemo(() => {
    const qNorm = normText(q.trim());
    return entradas.filter((e) => {
      if (tema && e.tema !== tema) return false;
      if (fase && e.fase !== fase) return false;
      if (impacto && e.impacto !== impacto) return false;
      if (tipo && e.tipo !== tipo) return false;
      if (qNorm) {
        const hay = normText(
          [
            e.titulo,
            e.acontecimento,
            e.contexto,
            e.acao,
            e.antecipacao,
            e.aprendizado,
            e.contorno,
            e.tema,
            e.fase,
            TIPOS[e.tipo],
            IMPACTOS[e.impacto],
            e.fonte ?? "",
          ].join(" "),
        );
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }, [entradas, q, tema, fase, impacto, tipo]);

  const filtradasById = useMemo(() => new Map(filtradas.map((e) => [e.id, e])), [filtradas]);

  const semanasOrdenadas = useMemo(
    () => [...semanas].sort((a, b) => b.semana.localeCompare(a.semana)),
    [semanas],
  );

  const filtradasOrdenadas = useMemo(
    () => [...filtradas].sort((a, b) => b.data.localeCompare(a.data)),
    [filtradas],
  );

  const impactoCounts = useMemo(() => {
    const counts: Record<Impacto, number> = { alto: 0, medio: 0, baixo: 0 };
    for (const e of entradas) counts[e.impacto] += 1;
    return counts;
  }, [entradas]);

  const tipoCounts = useMemo(() => {
    const counts = {} as Record<Tipo, number>;
    for (const k of Object.keys(TIPOS) as Tipo[]) counts[k] = 0;
    for (const e of entradas) counts[e.tipo] += 1;
    return counts;
  }, [entradas]);

  const allVisibleExpanded =
    filtradas.length > 0 && filtradas.every((e) => Boolean(expandedIds[e.id]));

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpandAll = () => {
    if (allVisibleExpanded) {
      setExpandedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const e of filtradas) next[e.id] = true;
    setExpandedIds(next);
  };

  const limparFiltros = () => {
    setQ("");
    setTema("");
    setFase("");
    setImpacto("");
    setTipo("");
  };

  const jumpToEntry = (entryId: string) => {
    if (!filtradasById.has(entryId)) {
      limparFiltros();
    }
    setExpandedIds((prev) => ({ ...prev, [entryId]: true }));
    setHighlightedId(entryId);
    window.setTimeout(() => {
      const el = document.getElementById(`kb-entry-${entryId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 60);
    window.setTimeout(() => {
      setHighlightedId((curr) => (curr === entryId ? null : curr));
    }, 1600);
  };

  const copySummary = async (e: Entrada) => {
    const text = [
      `📌 ${e.titulo} (${TIPOS[e.tipo]} · Impacto ${IMPACTOS[e.impacto]})`,
      `Tema: ${e.tema} | Fase: ${e.fase} | Data: ${formatBrDate(e.data)}`,
      `Aprendizado: ${e.aprendizado}`,
      `Como contornar: ${e.contorno}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(e.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === e.id ? null : curr)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const buildReportMarkdown = () => {
    const lines: string[] = [
      "# Síntese de Aprendizados",
      "",
      `Registros incluídos: ${filtradas.length} de ${entradas.length}`,
      "",
    ];
    if (top3.length > 0) {
      lines.push("## Top 3 lições prioritárias", "");
      top3.slice(0, 3).forEach((item, idx) => {
        lines.push(`${idx + 1}. ${item.licao}`);
      });
      lines.push("");
    }
    lines.push("## Registros", "");
    for (const e of filtradasOrdenadas) {
      lines.push(`### ${e.titulo}`);
      lines.push(`- **Tipo:** ${TIPOS[e.tipo]} | **Impacto:** ${IMPACTOS[e.impacto]} | **Tema:** ${e.tema} | **Fase:** ${e.fase} | **Data:** ${formatBrDate(e.data)}`);
      lines.push(`- **Aprendizado:** ${e.aprendizado}`);
      lines.push(`- **Como contornar:** ${e.contorno}`);
      lines.push("");
    }
    return lines.join("\n");
  };

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReportMarkdown());
      setCopiedId("__report__");
      window.setTimeout(() => setCopiedId((curr) => (curr === "__report__" ? null : curr)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const downloadReport = () => {
    const blob = new Blob([buildReportMarkdown()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sintese-aprendizados-${new Date().toLocaleDateString("en-CA")}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const renderEntryCard = (e: Entrada, idx: number) => {
    const isOpen = Boolean(expandedIds[e.id]);
    const isHighlighted = highlightedId === e.id;

    return (
      <article
        key={e.id}
        id={`kb-entry-${e.id}`}
        style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
        className={`kb-card-enter relative overflow-hidden rounded-2xl border bg-bg transition-all duration-200 ${
          isHighlighted
            ? "kb-highlight-pulse border-primary"
            : isOpen
              ? "border-primary/45 shadow-[var(--shadow)]"
              : "border-line hover:border-line-strong hover:shadow-[var(--shadow-sm)]"
        }`}
      >
        {/* Barra lateral de impacto */}
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 top-0 w-1"
          style={{ background: IMPACTO_ACCENT[e.impacto] }}
        />

        <button
          type="button"
          onClick={() => toggleExpand(e.id)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer flex-col gap-2.5 py-4 pl-5 pr-4 text-left transition-colors hover:bg-primary-soft/25"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`chip ${TIPO_CHIP[e.tipo]}`}>{TIPOS[e.tipo]}</span>
            <span className={`chip ${IMPACTO_CHIP[e.impacto]}`}>Impacto {IMPACTOS[e.impacto]}</span>
            <span className="chip chip-slate">{e.tema}</span>
            <span className="chip chip-slate">{e.fase}</span>
            <span className="ml-auto inline-flex items-center gap-2 text-xs tabular-nums text-mute">
              <span>~{formatBrDate(e.data)}</span>
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full border border-line bg-card text-mute transition-transform duration-200 ${
                  isOpen ? "rotate-180 border-primary/40 text-primary-ink" : ""
                }`}
                aria-hidden="true"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </span>
            </span>
          </div>

          <h3 className="m-0 font-display text-base font-bold leading-snug text-ink md:text-[17px]">
            {e.titulo}
          </h3>

          <p className="m-0 text-sm leading-relaxed text-mute">
            <strong className="font-semibold text-ink">Aprendizado:</strong> {e.aprendizado}
          </p>
        </button>

        {isOpen && (
          <div className="kb-panel-open border-t border-line bg-card/65 py-4 pl-5 pr-4">
            <div className="grid gap-3 md:grid-cols-2">
              {/* Bloco 1: Cenário */}
              <div className="rounded-xl border border-line bg-bg/90 p-3.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-mute">
                  <span className="h-2 w-2 rounded-full bg-mute/60" aria-hidden="true" />
                  Acontecimento
                </div>
                <p className="m-0 text-sm leading-relaxed text-ink">{e.acontecimento}</p>
              </div>

              <div className="rounded-xl border border-line bg-bg/90 p-3.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-mute">
                  <span className="h-2 w-2 rounded-full bg-mute/60" aria-hidden="true" />
                  Contexto / causa
                </div>
                <p className="m-0 text-sm leading-relaxed text-ink">{e.contexto}</p>
              </div>

              {/* Bloco 2: Resposta */}
              <div className="rounded-xl border border-line bg-bg/90 p-3.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary-ink">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                  Ação tomada
                </div>
                <p className="m-0 text-sm leading-relaxed text-ink">{e.acao}</p>
              </div>

              <div className="rounded-xl border border-line bg-bg/90 p-3.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--amber-fg)" }}>
                  <span className="h-2 w-2 rounded-full" style={{ background: "var(--amber-fg)" }} aria-hidden="true" />
                  O que poderia ter sido feito antes
                </div>
                <p className="m-0 text-sm leading-relaxed text-ink">{e.antecipacao}</p>
              </div>

              {/* Bloco 3: Lição & Contorno (Destaque) */}
              <div className="rounded-xl border border-primary/25 bg-primary-soft/55 p-3.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary-ink">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
                  </svg>
                  Aprendizado consolidado
                </div>
                <p className="m-0 text-sm font-medium leading-relaxed text-ink">{e.aprendizado}</p>
              </div>

              <div
                className="rounded-xl border p-3.5"
                style={{
                  borderColor: "color-mix(in srgb, var(--green-fg) 30%, var(--line))",
                  background: "color-mix(in srgb, var(--green-bg) 45%, var(--card))",
                }}
              >
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--green-fg)" }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  Como contornar no futuro
                </div>
                <p className="m-0 text-sm font-medium leading-relaxed text-ink">{e.contorno}</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <div className="text-xs text-mute">
                {e.fonte ? (
                  <span>
                    <strong className="font-semibold text-ink">Fonte:</strong> {e.fonte}
                  </span>
                ) : (
                  <span>Semana de {formatBrDate(e.semana)}</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => copySummary(e)}
                className="btn spring-btn inline-flex min-h-8 items-center gap-1.5 px-3 py-1 text-xs"
              >
                {copiedId === e.id ? (
                  <>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                    Copiado
                  </>
                ) : (
                  <>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="9" y="9" width="13" height="13" rx="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    Copiar resumo
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 4 KPI Tiles interativos */}
      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setImpacto("")}
          className={`kpi-tile spring-btn flex cursor-pointer flex-col gap-1.5 rounded-2xl !bg-card p-4 text-left shadow-[var(--shadow-sm)] transition-all md:p-5 ${
            !impacto ? "border-primary/50 ring-1 ring-primary/20" : ""
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">Total de registros</span>
          <span className="font-display text-3xl font-bold leading-none tabular-nums text-ink">
            <AnimatedNumber value={entradas.length} />
          </span>
          <span className="text-xs text-mute">Clique para ver todos</span>
        </button>

        <button
          type="button"
          onClick={() => setImpacto((prev) => (prev === "alto" ? "" : "alto"))}
          className={`kpi-tile spring-btn flex cursor-pointer flex-col gap-1.5 rounded-2xl !bg-card p-4 text-left shadow-[var(--shadow-sm)] transition-all md:p-5 ${
            impacto === "alto" ? "border-red-500/60 ring-2 ring-red-500/20" : ""
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">Impacto alto</span>
          <span className="font-display text-3xl font-bold leading-none tabular-nums" style={{ color: "var(--red-fg)" }}>
            <AnimatedNumber value={impactoCounts.alto} />
          </span>
          <span className="text-xs text-mute">
            {impacto === "alto" ? "Filtro ativo ✓" : "Clique para filtrar"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setImpacto((prev) => (prev === "medio" ? "" : "medio"))}
          className={`kpi-tile spring-btn flex cursor-pointer flex-col gap-1.5 rounded-2xl !bg-card p-4 text-left shadow-[var(--shadow-sm)] transition-all md:p-5 ${
            impacto === "medio" ? "border-amber-500/60 ring-2 ring-amber-500/20" : ""
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">Impacto médio</span>
          <span className="font-display text-3xl font-bold leading-none tabular-nums" style={{ color: "var(--amber-fg)" }}>
            <AnimatedNumber value={impactoCounts.medio} />
          </span>
          <span className="text-xs text-mute">
            {impacto === "medio" ? "Filtro ativo ✓" : "Clique para filtrar"}
          </span>
        </button>

        <div className="kpi-tile flex flex-col gap-1.5 rounded-2xl !bg-card p-4 shadow-[var(--shadow-sm)] md:p-5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">Semanas consolidadas</span>
          <span className="font-display text-3xl font-bold leading-none tabular-nums text-primary-ink">
            <AnimatedNumber value={semanas.length} />
          </span>
          <span className="text-xs text-mute">
            {impactoCounts.baixo} {impactoCounts.baixo === 1 ? "registro" : "registros"} de impacto baixo
          </span>
        </div>
      </section>

      {/* Top 3 lições estratégicas */}
      {top3.length > 0 && (
        <Reveal>
          <BentoCard className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionHeader
                title="Top 3 lições para os próximos projetos"
                subtitle="Síntese priorizada. Clique em qualquer registro de origem para ir direto até ele."
              />
              <span className="chip chip-primary text-[11px]">Prioridade estratégica</span>
            </div>

            <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-3">
              {top3.slice(0, 3).map((item, idx) => {
                const origens = item.baseadoEm
                  .map((id) => ({ id, title: titleById.get(id) }))
                  .filter((o): o is { id: string; title: string } => Boolean(o.title));

                return (
                  <li key={`${idx}-${item.licao}`} className="flex">
                    <SpotlightCard className="flex w-full flex-col justify-between gap-3 rounded-2xl border border-line bg-bg p-4 transition-colors hover:border-primary/40">
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-primary-soft font-display text-xs font-bold text-primary-ink tabular-nums">
                            0{idx + 1}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-mute">
                            Lição #{idx + 1}
                          </span>
                        </div>
                        <p className="m-0 text-sm font-medium leading-relaxed text-ink">{item.licao}</p>
                      </div>

                      {origens.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                          <span className="text-[10.5px] font-semibold uppercase tracking-wide text-mute">Base:</span>
                          {origens.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => jumpToEntry(o.id)}
                              className="spring-btn max-w-full cursor-pointer truncate rounded-lg border border-line bg-card px-2 py-0.5 text-[11px] font-medium text-primary-ink transition-colors hover:border-primary/45 hover:bg-primary-soft"
                              title={`Ir para: ${o.title}`}
                            >
                              {o.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </SpotlightCard>
                  </li>
                );
              })}
            </ol>
          </BentoCard>
        </Reveal>
      )}

      {/* Barra de Filtros Dinâmica */}
      <BentoCard className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-bold text-ink tabular-nums">
              {filtradas.length} de {entradas.length} registros
            </span>
            {hasFilter && (
              <span className="chip chip-primary text-[11px] tabular-nums">
                {activeFilterCount} {activeFilterCount === 1 ? "filtro ativo" : "filtros ativos"}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Alternador de visualização */}
            <div className="inline-flex rounded-xl border border-line bg-bg p-0.5" role="group" aria-label="Modo de visualização">
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === "timeline"
                    ? "bg-primary text-white shadow-sm"
                    : "text-mute hover:text-ink"
                }`}
              >
                Por semana
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === "cards"
                    ? "bg-primary text-white shadow-sm"
                    : "text-mute hover:text-ink"
                }`}
              >
                Lista direta
              </button>
            </div>

            {filtradas.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void copyReport()}
                  className="btn spring-btn min-h-8 px-3 py-1 text-xs"
                >
                  {copiedId === "__report__" ? "✓ Síntese copiada" : "Copiar síntese"}
                </button>
                <button
                  type="button"
                  onClick={downloadReport}
                  className="btn spring-btn min-h-8 px-3 py-1 text-xs"
                >
                  Baixar .md
                </button>
                <button
                  type="button"
                  onClick={toggleExpandAll}
                  className="btn spring-btn min-h-8 px-3 py-1 text-xs"
                >
                  {allVisibleExpanded ? "Recolher todos" : "Expandir todos"}
                </button>
              </>
            )}

            {hasFilter && (
              <button type="button" onClick={limparFiltros} className="btn spring-btn min-h-8 px-3 py-1 text-xs">
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        {/* Busca + Tema + Fase */}
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar em título, aprendizado, ação, contorno..."
              aria-label="Buscar registros"
              className="min-h-10 w-full rounded-xl border border-line-strong bg-bg pl-9 pr-3 text-sm text-ink outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <select
            value={tema}
            onChange={(e) => setTema(e.target.value)}
            aria-label="Filtrar por tema"
            className="min-h-10 rounded-xl border border-line-strong bg-bg px-3 text-sm text-ink outline-none focus:border-primary"
          >
            <option value="">Todos os temas</option>
            {temasDisponiveis.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={fase}
            onChange={(e) => setFase(e.target.value)}
            aria-label="Filtrar por fase"
            className="min-h-10 rounded-xl border border-line-strong bg-bg px-3 text-sm text-ink outline-none focus:border-primary"
          >
            <option value="">Todas as fases</option>
            {fasesDisponiveis.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>

        {/* Pills clicáveis de Tipo */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-3">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-mute">Tipo:</span>
          <button
            type="button"
            onClick={() => setTipo("")}
            className={`spring-btn cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
              !tipo
                ? "border-primary bg-primary text-white"
                : "border-line bg-bg text-mute hover:border-line-strong hover:text-ink"
            }`}
          >
            Todos
          </button>
          {(Object.keys(TIPOS) as Tipo[]).map((k) => {
            const count = tipoCounts[k] ?? 0;
            const active = tipo === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setTipo((prev) => (prev === k ? "" : k))}
                className={`spring-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "border-primary bg-primary-soft text-primary-ink"
                    : "border-line bg-bg text-mute hover:border-line-strong hover:text-ink"
                } ${count === 0 && !active ? "opacity-50" : ""}`}
              >
                <span>{TIPOS[k]}</span>
                <span className="text-[10.5px] opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      </BentoCard>

      {/* Lista de Resultados */}
      {hasFilter && filtradas.length === 0 ? (
        <BentoCard className="kb-card-enter flex flex-col items-start gap-3 p-6">
          <p className="m-0 text-sm text-mute">Nenhum registro encontrado com os filtros atuais.</p>
          <button type="button" onClick={limparFiltros} className="btn btn-primary spring-btn text-xs">
            Limpar filtros
          </button>
        </BentoCard>
      ) : viewMode === "cards" ? (
        <div className="flex flex-col gap-3">
          {filtradasOrdenadas.map((e, idx) => renderEntryCard(e, idx))}
        </div>
      ) : (
        <div className="relative flex flex-col gap-5">
          {semanasOrdenadas.map((sem) => {
            const itensSemana = sem.entradas
              .map((id) => filtradasById.get(id))
              .filter((e): e is Entrada => Boolean(e));

            if (hasFilter && itensSemana.length === 0) {
              return null;
            }

            return (
              <BentoCard key={`${sem.projeto}-${sem.semana}`} className="flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-3">
                  <div className="flex items-start gap-3">
                    <span
                      className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-ink"
                      aria-hidden="true"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <h2 className="m-0 font-display text-lg font-bold tracking-tight text-ink">
                        Semana de {formatBrDate(sem.semana)}
                      </h2>
                      <p className="m-0 text-sm text-mute">{sem.resumo || "Sem eventos relevantes"}</p>
                    </div>
                  </div>

                  <span className="chip chip-primary tabular-nums">
                    {itensSemana.length} {itensSemana.length === 1 ? "registro" : "registros"}
                  </span>
                </div>

                {itensSemana.length === 0 ? (
                  <p className="m-0 text-sm text-mute">Sem eventos relevantes nesta semana.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {itensSemana.map((e, idx) => renderEntryCard(e, idx))}
                  </div>
                )}
              </BentoCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
