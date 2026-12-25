"use client";

import { DEFAULT_TZ } from "@/lib/task-dates";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatedNumber, Reveal, SpotlightCard } from "@/components/mva-motion";
import { BentoCard, SectionHeader } from "@/components/ui";
import { IMPACTOS, TIPOS, type Entrada, type Impacto, type Licao, type Projeto, type Tipo } from "@/lib/kb-model";

export type ProjectSummary = {
  projeto: Projeto;
  totalEntradas: number;
  alto: number;
  medio: number;
  baixo: number;
  totalSemanas: number;
  ultimaConsolidacao: string | null;
  topTemas: { tema: string; count: number }[];
  destaqueLicao: Licao | null;
  ultimoAprendizado: string | null;
};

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

function formatBrDate(isoDate: string | null): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "—";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

function normText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function ConhecimentoHub({
  summaries,
  entradas,
  totalSemanas,
  atualizadoEm,
}: {
  summaries: ProjectSummary[];
  entradas: Entrada[];
  totalSemanas: number;
  atualizadoEm: string;
}) {
  const [query, setQuery] = useState("");

  const totalRegistros = entradas.length;
  const totalAlto = useMemo(() => entradas.filter((e) => e.impacto === "alto").length, [entradas]);
  const projetoNomeById = useMemo(
    () => new Map(summaries.map((s) => [s.projeto.id, s.projeto.nome])),
    [summaries],
  );

  const qNorm = normText(query.trim());

  const filteredSummaries = useMemo(() => {
    if (!qNorm) return summaries;
    return summaries.filter((s) => {
      const hay = normText(
        [
          s.projeto.nome,
          s.projeto.cliente ?? "",
          s.projeto.descricao ?? "",
          ...s.topTemas.map((t) => t.tema),
          s.destaqueLicao?.licao ?? "",
        ].join(" "),
      );
      if (hay.includes(qNorm)) return true;
      return entradas.some(
        (e) =>
          e.projeto === s.projeto.id &&
          normText([e.titulo, e.aprendizado, e.contorno, e.tema, e.fase].join(" ")).includes(qNorm),
      );
    });
  }, [summaries, entradas, qNorm]);

  const matchedEntries = useMemo(() => {
    if (!qNorm) return [];
    return entradas
      .filter((e) =>
        normText(
          [
            e.titulo,
            e.aprendizado,
            e.contorno,
            e.acontecimento,
            e.acao,
            e.tema,
            e.fase,
            TIPOS[e.tipo],
            IMPACTOS[e.impacto],
          ].join(" "),
        ).includes(qNorm),
      )
      .slice(0, 8);
  }, [entradas, qNorm]);

  const lastUpdateLabel = useMemo(() => {
    if (!atualizadoEm) return null;
    const dt = new Date(atualizadoEm);
    if (Number.isNaN(dt.getTime())) return null;
    return dt.toLocaleDateString("pt-BR", { timeZone: DEFAULT_TZ, day: "2-digit", month: "2-digit", year: "numeric" });
  }, [atualizadoEm]);

  return (
    <div className="flex flex-col gap-6">
      {/* Hero Banner MVA */}
      <section className="relative overflow-hidden rounded-[26px] border border-line bg-card p-6 shadow-[var(--shadow-sm)] md:p-8">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-45" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--primary) 0%, transparent 70%)" }}
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex max-w-2xl flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="kicker">Base de Conhecimento · MVA Solutions</span>
                <span className="chip chip-blue inline-flex items-center gap-1.5 text-[11px]">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="11" width="18" height="11" rx="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Cifrada AES-256
                </span>
              </div>
              <h1 className="m-0 font-display text-3xl font-bold tracking-tight text-ink md:text-4xl">
                Inteligência consolidada por projeto
              </h1>
              <p className="m-0 text-sm leading-relaxed text-mute md:text-[15px]">
                Explore decisões, mudanças de rota, aprendizados e contornos práticos registrados semana a semana para acelerar entregas futuras.
              </p>
            </div>

            {lastUpdateLabel && (
              <div className="flex items-center gap-2 rounded-2xl border border-line bg-bg/90 px-3.5 py-2 text-xs text-mute backdrop-blur-sm">
                <span className="live-dot h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                <span>
                  Base atualizada em <strong className="font-semibold text-ink tabular-nums">{lastUpdateLabel}</strong>
                </span>
              </div>
            )}
          </div>

          {/* 4 KPI Tiles animados */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="kpi-tile flex flex-col gap-1.5 rounded-2xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">Projetos</span>
              <span className="font-display text-3xl font-bold leading-none tabular-nums text-ink">
                <AnimatedNumber value={summaries.length} />
              </span>
              <span className="text-xs text-mute">mapeados na base</span>
            </div>

            <div className="kpi-tile flex flex-col gap-1.5 rounded-2xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">Registros</span>
              <span className="font-display text-3xl font-bold leading-none tabular-nums text-primary-ink">
                <AnimatedNumber value={totalRegistros} />
              </span>
              <span className="text-xs text-mute">aprendizados ativos</span>
            </div>

            <div className="kpi-tile flex flex-col gap-1.5 rounded-2xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">Impacto alto</span>
              <span className="font-display text-3xl font-bold leading-none tabular-nums" style={{ color: "var(--red-fg)" }}>
                <AnimatedNumber value={totalAlto} />
              </span>
              <span className="text-xs text-mute">pontos críticos</span>
            </div>

            <div className="kpi-tile flex flex-col gap-1.5 rounded-2xl p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">Consolidações</span>
              <span className="font-display text-3xl font-bold leading-none tabular-nums text-ink">
                <AnimatedNumber value={totalSemanas} />
              </span>
              <span className="text-xs text-mute">semanas registradas</span>
            </div>
          </div>

          {/* Busca global instantânea */}
          {summaries.length > 0 && (
            <div className="relative">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar em todos os projetos por tema, decisão, erro, aprendizado ou contorno..."
                aria-label="Buscar na Base de Conhecimento"
                className="min-h-12 w-full rounded-2xl border border-line-strong bg-bg/95 pl-10 pr-24 text-sm text-ink shadow-[var(--shadow-sm)] outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="spring-btn absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-xl border border-line bg-card px-2.5 py-1 text-xs font-semibold text-mute hover:text-ink"
                >
                  Limpar
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Resultados diretos da busca global */}
      {qNorm && (
        <BentoCard className="kb-card-enter flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHeader
              title="Registros encontrados na busca"
              subtitle={
                matchedEntries.length > 0
                  ? `Mostrando ${matchedEntries.length} ${matchedEntries.length === 1 ? "correspondência direta" : "correspondências diretas"}`
                  : "Nenhum aprendizado corresponde diretamente ao termo digitado."
              }
            />
          </div>

          {matchedEntries.length > 0 && (
            <div className="grid gap-2.5 md:grid-cols-2">
              {matchedEntries.map((entry, idx) => (
                <Link
                  key={entry.id}
                  href={`/conhecimento/${entry.projeto}?q=${encodeURIComponent(query.trim())}`}
                  style={{ animationDelay: `${idx * 35}ms` }}
                  className="kb-card-enter spring-btn group flex flex-col gap-2 rounded-2xl border border-line bg-bg p-3.5 no-underline transition-colors hover:border-primary/45 hover:bg-primary-soft/40"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="chip chip-primary text-[10px]">
                      {projetoNomeById.get(entry.projeto) ?? entry.projeto}
                    </span>
                    <span className={`chip ${TIPO_CHIP[entry.tipo]} text-[10px]`}>{TIPOS[entry.tipo]}</span>
                    <span className={`chip ${IMPACTO_CHIP[entry.impacto]} text-[10px]`}>{IMPACTOS[entry.impacto]}</span>
                  </div>
                  <div className="font-display text-sm font-semibold text-ink group-hover:text-primary-ink">
                    {entry.titulo}
                  </div>
                  <p className="m-0 line-clamp-2 text-xs leading-relaxed text-mute">
                    {entry.aprendizado}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </BentoCard>
      )}

      {/* Estado vazio */}
      {summaries.length === 0 ? (
        <BentoCard className="flex flex-col gap-2 p-6">
          <SectionHeader
            title="Nenhum projeto publicado ainda"
            subtitle="Execute a carga inicial (scripts/kb.ts append) para publicar o primeiro lote cifrado."
          />
        </BentoCard>
      ) : filteredSummaries.length === 0 ? (
        <BentoCard className="kb-card-enter flex flex-col items-start gap-3 p-6">
          <p className="m-0 text-sm text-mute">Nenhum projeto encontrado para “{query.trim()}”.</p>
          <button type="button" onClick={() => setQuery("")} className="btn spring-btn text-xs">
            Limpar busca
          </button>
        </BentoCard>
      ) : (
        <section aria-label="Projetos" className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <span className="kicker">Projetos na base</span>
            <span className="text-xs font-medium text-mute tabular-nums">
              {filteredSummaries.length} {filteredSummaries.length === 1 ? "projeto" : "projetos"}
            </span>
          </div>

          <div className={`grid gap-4 ${filteredSummaries.length === 1 ? "grid-cols-1" : "md:grid-cols-2"}`}>
            {filteredSummaries.map((item, idx) => {
              const { projeto, totalEntradas, alto, medio, baixo, totalSemanas: projSemanas, ultimaConsolidacao, topTemas, destaqueLicao, ultimoAprendizado } = item;
              const pctAlto = totalEntradas > 0 ? Math.round((alto / totalEntradas) * 100) : 0;
              const pctMedio = totalEntradas > 0 ? Math.round((medio / totalEntradas) * 100) : 0;
              const pctBaixo = totalEntradas > 0 ? Math.max(0, 100 - pctAlto - pctMedio) : 0;
              const subtitle = [projeto.cliente, projeto.descricao].filter(Boolean).join(" · ");

              return (
                <Reveal key={projeto.id} delay={idx * 60}>
                  <SpotlightCard className="bento-card flex h-full flex-col justify-between gap-5 p-6">
                    <div className="flex flex-col gap-4">
                      {/* Cabeçalho do projeto */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="chip chip-primary text-[11px] font-semibold">Projeto</span>
                            <span className="text-xs font-medium text-mute tabular-nums">
                              {projSemanas} {projSemanas === 1 ? "semana" : "semanas"}
                            </span>
                          </div>
                          <h2 className="m-0 font-display text-xl font-bold tracking-tight text-ink md:text-2xl">
                            {projeto.nome}
                          </h2>
                          {subtitle && <p className="m-0 text-sm text-mute">{subtitle}</p>}
                        </div>

                        <div className="flex shrink-0 flex-col items-end rounded-2xl border border-line bg-bg px-3 py-2 text-right">
                          <span className="font-display text-2xl font-bold leading-none text-ink tabular-nums">
                            {totalEntradas}
                          </span>
                          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-mute">
                            {totalEntradas === 1 ? "registro" : "registros"}
                          </span>
                        </div>
                      </div>

                      {/* Barra proporcional de impacto */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-[11px] font-medium text-mute">
                          <span>Distribuição de impacto</span>
                          <span className="flex items-center gap-2.5 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full" style={{ background: "var(--red-fg)" }} />
                              {alto} alto
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full" style={{ background: "var(--amber-fg)" }} />
                              {medio} médio
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full" style={{ background: "var(--green-fg)" }} />
                              {baixo} baixo
                            </span>
                          </span>
                        </div>
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-line/70">
                          {pctAlto > 0 && (
                            <div
                              className="h-full transition-[width] duration-500 ease-out"
                              style={{ width: `${pctAlto}%`, background: "var(--red-fg)" }}
                              title={`${alto} de impacto alto`}
                            />
                          )}
                          {pctMedio > 0 && (
                            <div
                              className="h-full transition-[width] duration-500 ease-out"
                              style={{ width: `${pctMedio}%`, background: "var(--amber-fg)" }}
                              title={`${medio} de impacto médio`}
                            />
                          )}
                          {pctBaixo > 0 && (
                            <div
                              className="h-full transition-[width] duration-500 ease-out"
                              style={{ width: `${pctBaixo}%`, background: "var(--green-fg)" }}
                              title={`${baixo} de impacto baixo`}
                            />
                          )}
                        </div>
                      </div>

                      {/* Destaque de aprendizado / Top 1 */}
                      {(destaqueLicao?.licao || ultimoAprendizado) && (
                        <div className="rounded-2xl border border-line bg-bg/90 p-3.5">
                          <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-primary-ink">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                            </svg>
                            {destaqueLicao ? "Lição #1 prioritária" : "Último aprendizado"}
                          </div>
                          <p className="m-0 line-clamp-2 text-xs leading-relaxed text-ink">
                            {destaqueLicao?.licao ?? ultimoAprendizado}
                          </p>
                        </div>
                      )}

                      {/* Temas principais clicáveis */}
                      {topTemas.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {topTemas.map((t) => (
                            <Link
                              key={t.tema}
                              href={`/conhecimento/${projeto.id}?tema=${encodeURIComponent(t.tema)}`}
                              className="chip chip-slate no-underline transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary-ink"
                              title={`Filtrar ${projeto.nome} por ${t.tema}`}
                            >
                              {t.tema}
                              <span className="ml-1 opacity-70 tabular-nums">{t.count}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer do card */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                      <span className="text-xs text-mute tabular-nums">
                        Última consolidação: <strong className="font-semibold text-ink">{formatBrDate(ultimaConsolidacao)}</strong>
                      </span>

                      <Link
                        href={`/conhecimento/${projeto.id}`}
                        className="btn btn-primary spring-btn inline-flex items-center gap-1.5 no-underline"
                      >
                        <span>Explorar aprendizados</span>
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="arrow-nudge"
                        >
                          <path d="M5 12h14M13 5l7 7-7 7" />
                        </svg>
                      </Link>
                    </div>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
