"use client";

import { useState } from "react";

type TabId = "hoje" | "emails" | "newsletters" | "conhecimento" | "clickup";

const TABS: { id: TabId; label: string; status: string }[] = [
  { id: "hoje", label: "Hoje", status: "Sincronizado" },
  { id: "emails", label: "E-mails", status: "Triagem ativa" },
  { id: "newsletters", label: "Newsletters", status: "Áudio pronto" },
  { id: "clickup", label: "ClickUp", status: "Em dia" },
  { id: "conhecimento", label: "Conhecimento", status: "Cifrado AES-256" },
];

export default function LandingShowcase() {
  const [active, setActive] = useState<TabId>("hoje");
  const current = TABS.find((t) => t.id === active) ?? TABS[0];

  return (
    <div className="relative mx-auto mt-14 w-full max-w-[1060px] rounded-[24px] border border-line bg-card text-left shadow-[0_24px_60px_rgba(11,18,32,0.10),0_0_0_8px_color-mix(in_srgb,var(--card)_55%,transparent)]">
      {/* Barra superior estilo janela */}
      <div className="flex items-center gap-3.5 border-b border-line px-4 py-3 text-xs text-mute sm:px-5">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          <i className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <i className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <i className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        </span>
        <span className="font-medium">MY-VIEW · Painel executivo</span>
        <span className="ml-auto rounded-full bg-primary-soft px-3 py-1 text-[11px] font-semibold text-primary-ink">
          Prévia interativa
        </span>
      </div>

      {/* Corpo em 2 colunas: menu lateral + conteúdo ao vivo */}
      <div className="grid md:grid-cols-[215px_1fr]">
        <div
          role="tablist"
          aria-label="Módulos do MY-VIEW"
          className="flex gap-1 overflow-x-auto border-b border-line p-3 md:flex-col md:overflow-visible md:border-b-0 md:border-r md:p-4"
        >
          {TABS.map((tab) => {
            const isActive = tab.id === active;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActive(tab.id)}
                className={`cursor-pointer whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                  isActive
                    ? "bg-primary-soft font-semibold text-primary-ink"
                    : "font-medium text-mute hover:bg-bg hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 font-display text-xl font-bold tracking-tight text-ink">
              {current.label}
            </h2>
            <span className="chip chip-green text-[11px] font-semibold">{current.status}</span>
          </div>

          {active === "hoje" && (
            <div key="hoje" className="kb-card-enter grid gap-4 md:grid-cols-[1.08fr_0.92fr]">
              <div className="flex flex-col gap-3">
                <div className="rounded-xl border border-line bg-bg p-3.5">
                  <small className="block text-[11px] font-semibold uppercase tracking-wider text-mute">
                    Resumo da manhã
                  </small>
                  <p className="m-0 mt-1 text-sm font-medium text-ink">
                    3 reuniões confirmadas · 2 blocos livres de 90 min para foco profundo.
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-bg p-3.5">
                  <small className="block text-[11px] font-semibold uppercase tracking-wider text-mute">
                    Próximo compromisso
                  </small>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">Alinhamento semanal · Projeto KES</span>
                    <span className="chip chip-blue text-[11px] tabular-nums">10:30</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-xl border border-line-strong bg-card px-3 py-1.5 text-xs font-semibold text-ink">
                    ▶ Ouvir meu dia
                  </span>
                  <span className="rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-white">
                    Foco 25 min
                  </span>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-line bg-bg">
                <div className="flex items-center gap-1.5 border-b border-line px-3.5 py-2.5 text-[11px] text-mute">
                  <i className="h-2 w-2 rounded-full bg-line-strong" />
                  <i className="h-2 w-2 rounded-full bg-line-strong" />
                  <i className="h-2 w-2 rounded-full bg-line-strong" />
                  <span className="ml-auto rounded-full bg-green-500/15 px-2.5 py-0.5 font-semibold text-green-700 dark:text-green-400">
                    No ar
                  </span>
                </div>
                <div className="p-3.5">
                  <div
                    className="flex flex-col gap-3 rounded-xl p-4 text-white"
                    style={{ background: "linear-gradient(135deg, #0B1220, #1D4ED8)" }}
                  >
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-blue-200">
                      COCKPIT EXECUTIVO
                    </span>
                    <strong className="font-display text-lg leading-tight tracking-tight">
                      Tudo o que exige sua atenção, sem ruído.
                    </strong>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#0B1220]">
                        2 e-mails críticos
                      </span>
                      <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
                        4 entregas hoje
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {active === "emails" && (
            <div key="emails" className="kb-card-enter flex flex-col gap-3.5">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl p-3" style={{ background: "var(--k-acao)", color: "var(--kt-acao)" }}>
                  <div className="font-display text-2xl font-bold leading-none tabular-nums">2</div>
                  <div className="mt-1 text-xs font-semibold">Ação · 1</div>
                </div>
                <div className="rounded-2xl p-3" style={{ background: "var(--k-financeiro)", color: "var(--kt-financeiro)" }}>
                  <div className="font-display text-2xl font-bold leading-none tabular-nums">1</div>
                  <div className="mt-1 text-xs font-semibold">Financeiro · 2</div>
                </div>
                <div className="rounded-2xl p-3" style={{ background: "var(--k-trabalho)", color: "var(--kt-trabalho)" }}>
                  <div className="font-display text-2xl font-bold leading-none tabular-nums">4</div>
                  <div className="mt-1 text-xs font-semibold">Trabalho · 4</div>
                </div>
                <div className="rounded-2xl p-3" style={{ background: "#C4B5FD", color: "#1E103C" }}>
                  <div className="font-display text-2xl font-bold leading-none tabular-nums">3</div>
                  <div className="mt-1 text-xs font-semibold">Projeto KES · 8</div>
                </div>
              </div>
              <div className="rounded-xl border border-line bg-bg p-3.5 text-sm text-mute">
                <strong className="text-ink">Triagem por atalhos:</strong> arquive, agende no Google Agenda, transforme em tarefa no ClickUp ou gere rascunho com IA em um clique.
              </div>
            </div>
          )}

          {active === "newsletters" && (
            <div key="newsletters" className="kb-card-enter grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-bg p-4">
                <div className="flex items-center justify-between">
                  <span className="chip chip-blue text-[11px]">IA</span>
                  <span className="font-mono text-[11px] text-mute">Hoje · 09:07</span>
                </div>
                <div className="font-display text-sm font-bold text-ink">Resumo Diário de Notícias de IA</div>
                <div className="flex gap-2">
                  <span className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-white">🔊 Ouvir completo</span>
                  <span className="rounded-lg border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink">✨ Resumo 30s</span>
                </div>
              </div>
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-bg p-4">
                <div className="flex items-center justify-between">
                  <span className="chip chip-violet text-[11px]">Geo Político</span>
                  <span className="font-mono text-[11px] text-mute">Hoje · 09:24</span>
                </div>
                <div className="font-display text-sm font-bold text-ink">Resumo Geo Político</div>
                <div className="flex gap-2">
                  <span className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-white">🔊 Ouvir completo</span>
                  <span className="rounded-lg border border-line bg-card px-2.5 py-1 text-[11px] font-semibold text-ink">✨ Resumo 30s</span>
                </div>
              </div>
            </div>
          )}

          {active === "clickup" && (
            <div key="clickup" className="kb-card-enter flex flex-col gap-2.5">
              {[
                { title: "Validar matriz de governança digital", tag: "Hoje", tone: "chip-red" },
                { title: "Revisar status report semanal do cliente", tag: "Em andamento", tone: "chip-blue" },
                { title: "Publicar aprendizados consolidados da semana", tag: "Concluído", tone: "chip-green" },
              ].map((t) => (
                <div key={t.title} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg px-3.5 py-2.5">
                  <span className="text-sm font-medium text-ink">{t.title}</span>
                  <span className={`chip ${t.tone} text-[11px]`}>{t.tag}</span>
                </div>
              ))}
            </div>
          )}

          {active === "conhecimento" && (
            <div key="conhecimento" className="kb-card-enter flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-line bg-bg p-3">
                  <div className="text-[11px] font-semibold uppercase text-mute">Registros</div>
                  <div className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">7</div>
                </div>
                <div className="rounded-xl border border-line bg-bg p-3">
                  <div className="text-[11px] font-semibold uppercase text-mute">Impacto alto</div>
                  <div className="mt-1 font-display text-2xl font-bold tabular-nums" style={{ color: "var(--red-fg)" }}>3</div>
                </div>
                <div className="rounded-xl border border-line bg-bg p-3">
                  <div className="text-[11px] font-semibold uppercase text-mute">Top lições</div>
                  <div className="mt-1 font-display text-2xl font-bold tabular-nums text-primary-ink">3</div>
                </div>
              </div>
              <div className="rounded-xl border border-primary/25 bg-primary-soft/50 p-3.5 text-xs leading-relaxed text-ink">
                <strong className="text-primary-ink">Lição #1:</strong> Decisões, riscos e contornos práticos consolidados semanalmente com busca instantânea e criptografia AES-256.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
