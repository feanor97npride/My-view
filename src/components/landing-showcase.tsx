"use client";

import { useState } from "react";

type SolutionId = "sites" | "sistemas" | "automacao" | "governanca" | "integracoes";

const SOLUTIONS: { id: SolutionId; label: string; status: string }[] = [
  { id: "sites", label: "Sites & Landing Pages", status: "Alta conversão" },
  { id: "sistemas", label: "Portais & Sistemas", status: "Sob medida" },
  { id: "automacao", label: "Automações & IA", status: "Fluxo ativo" },
  { id: "governanca", label: "Governança Digital", status: "Estruturado" },
  { id: "integracoes", label: "Integrações & APIs", status: "Conectado" },
];

export default function LandingShowcase() {
  const [active, setActive] = useState<SolutionId>("sites");
  const current = SOLUTIONS.find((s) => s.id === active) ?? SOLUTIONS[0];

  return (
    <div className="relative mx-auto mt-14 w-full max-w-[1060px] rounded-[24px] border border-line bg-card text-left shadow-[0_24px_60px_rgba(11,18,32,0.10),0_0_0_8px_color-mix(in_srgb,var(--card)_55%,transparent)]">
      {/* Barra superior estilo janela */}
      <div className="flex items-center gap-3.5 border-b border-line px-4 py-3 text-xs text-mute sm:px-5">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          <i className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <i className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <i className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        </span>
        <span className="font-medium">MVA Solutions · Vitrine de soluções</span>
        <span className="ml-auto rounded-full bg-primary-soft px-3 py-1 text-[11px] font-semibold text-primary-ink">
          Demonstração interativa
        </span>
      </div>

      {/* Corpo em 2 colunas: menu lateral + prévia interativa */}
      <div className="grid md:grid-cols-[230px_1fr]">
        <div
          role="tablist"
          aria-label="Frentes de solução da MVA Solutions"
          className="flex gap-1 overflow-x-auto border-b border-line p-3 md:flex-col md:overflow-visible md:border-b-0 md:border-r md:p-4"
        >
          {SOLUTIONS.map((sol) => {
            const isActive = sol.id === active;
            return (
              <button
                key={sol.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActive(sol.id)}
                className={`cursor-pointer whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                  isActive
                    ? "bg-primary-soft font-semibold text-primary-ink"
                    : "font-medium text-mute hover:bg-bg hover:text-ink"
                }`}
              >
                {sol.label}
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

          {active === "sites" && (
            <div key="sites" className="kb-card-enter grid gap-4 md:grid-cols-[1.05fr_0.95fr]">
              <div className="flex flex-col gap-3">
                <div className="rounded-xl border border-line bg-bg p-3.5">
                  <small className="block text-[11px] font-semibold uppercase tracking-wider text-mute">
                    Objetivo
                  </small>
                  <p className="m-0 mt-1 text-sm font-medium text-ink">
                    Apresentar sua oferta com clareza logo na primeira tela e converter visitantes em conversas qualificadas.
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-bg p-3.5">
                  <small className="block text-[11px] font-semibold uppercase tracking-wider text-mute">
                    O que entregamos
                  </small>
                  <p className="m-0 mt-1 text-xs leading-relaxed text-mute">
                    Design responsivo, carregamento ultrarrápido, SEO técnico configurado, domínio próprio e formulários integrados.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="chip chip-blue text-[11px]">Next.js / React</span>
                  <span className="chip chip-slate text-[11px]">SEO técnico</span>
                  <span className="chip chip-green text-[11px]">Mobile-first</span>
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
                      SUA MARCA EM DESTAQUE
                    </span>
                    <strong className="font-display text-lg leading-tight tracking-tight">
                      Presença digital clara, rápida e pronta para gerar negócios.
                    </strong>
                    <span className="w-fit rounded-full bg-white px-3.5 py-1 text-[11px] font-bold text-[#0B1220]">
                      Falar com a equipe →
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {active === "sistemas" && (
            <div key="sistemas" className="kb-card-enter flex flex-col gap-3.5">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl border border-line bg-bg p-3">
                  <div className="text-[11px] font-semibold uppercase text-mute">Perfis RBAC</div>
                  <div className="mt-1 font-display text-2xl font-bold text-ink">100%</div>
                  <div className="text-[11px] text-mute">Acesso por tela</div>
                </div>
                <div className="rounded-2xl border border-line bg-bg p-3">
                  <div className="text-[11px] font-semibold uppercase text-mute">Dashboards</div>
                  <div className="mt-1 font-display text-2xl font-bold text-primary-ink">Ao vivo</div>
                  <div className="text-[11px] text-mute">KPIs operacionais</div>
                </div>
                <div className="rounded-2xl border border-line bg-bg p-3">
                  <div className="text-[11px] font-semibold uppercase text-mute">Banco SQL</div>
                  <div className="mt-1 font-display text-2xl font-bold text-ink">Cloud</div>
                  <div className="text-[11px] text-mute">Escalável e seguro</div>
                </div>
                <div className="rounded-2xl border border-line bg-bg p-3">
                  <div className="text-[11px] font-semibold uppercase text-mute">Case próprio</div>
                  <div className="mt-1 font-display text-2xl font-bold text-primary-ink">MY-VIEW</div>
                  <div className="text-[11px] text-mute">Cockpit executivo</div>
                </div>
              </div>
              <div className="rounded-xl border border-line bg-bg p-3.5 text-sm text-mute">
                <strong className="text-ink">Sistemas construídos para a sua regra de negócio:</strong> portais de clientes, painéis administrativos, controle de entregas e gestão interna sem depender de planilhas soltas.
              </div>
            </div>
          )}

          {active === "automacao" && (
            <div key="automacao" className="kb-card-enter flex flex-col gap-3">
              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-line bg-bg p-3.5">
                  <span className="chip chip-blue text-[10px]">1 · Captura</span>
                  <div className="mt-2 font-display text-sm font-bold text-ink">E-mail, formulário ou webhook</div>
                  <p className="m-0 mt-1 text-xs text-mute">Entrada automática sem copiar e colar manualmente.</p>
                </div>
                <div className="rounded-xl border border-primary/30 bg-primary-soft/50 p-3.5">
                  <span className="chip chip-primary text-[10px]">2 · Inteligência IA</span>
                  <div className="mt-2 font-display text-sm font-bold text-ink">Classifica, resume e prioriza</div>
                  <p className="m-0 mt-1 text-xs text-mute">Triagem por categoria, rascunhos e briefings em áudio.</p>
                </div>
                <div className="rounded-xl border border-line bg-bg p-3.5">
                  <span className="chip chip-green text-[10px]">3 · Ação</span>
                  <div className="mt-2 font-display text-sm font-bold text-ink">Tarefa, agenda ou alerta</div>
                  <p className="m-0 mt-1 text-xs text-mute">Disparo direto no ClickUp, CRM, Agenda ou painel.</p>
                </div>
              </div>
            </div>
          )}

          {active === "governanca" && (
            <div key="governanca" className="kb-card-enter flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-bg p-4">
                  <span className="chip chip-violet text-[10px]">Base de Conhecimento</span>
                  <div className="mt-2 font-display text-sm font-bold text-ink">Decisões e aprendizados vivos</div>
                  <p className="m-0 mt-1 text-xs leading-relaxed text-mute">
                    Estruturação semanal de riscos, contornos e lições aprendidas por projeto com criptografia AES-256.
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-bg p-4">
                  <span className="chip chip-blue text-[10px]">Ritos & Indicadores</span>
                  <div className="mt-2 font-display text-sm font-bold text-ink">Visibilidade para liderança</div>
                  <p className="m-0 mt-1 text-xs leading-relaxed text-mute">
                    Frameworks de governança digital, status reports padronizados e métricas claras de entrega.
                  </p>
                </div>
              </div>
            </div>
          )}

          {active === "integracoes" && (
            <div key="integracoes" className="kb-card-enter flex flex-col gap-3">
              <div className="flex flex-wrap gap-2 rounded-xl border border-line bg-bg p-4">
                {[
                  "Google Workspace (Gmail, Agenda, Drive)",
                  "ClickUp & Gestão de Tarefas",
                  "GitHub Actions & CI/CD",
                  "Modelos de IA (Claude / OpenAI)",
                  "APIs REST & Webhooks",
                  "PostgreSQL / Neon Cloud",
                ].map((item) => (
                  <span key={item} className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink">
                    {item}
                  </span>
                ))}
              </div>
              <p className="m-0 text-xs text-mute">
                Conectamos as ferramentas que sua empresa já utiliza com autenticação OAuth 2.0, tokens cifrados e monitoramento contínuo.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
