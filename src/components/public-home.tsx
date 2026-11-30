import Link from "next/link";
import { signIn } from "@/auth";
import LandingShowcase from "@/components/landing-showcase";
import { MvaBrand, MvaMark } from "@/components/mva-brand";
import { AnimatedNumber, Reveal, SpotlightCard } from "@/components/mva-motion";

const HERO_WORDS = ["Sua", "rotina", "executiva", "em", "um", "só", "painel."];

const MARQUEE_ROW_1 = [
  "Google Agenda",
  "Triagem inteligente Gmail",
  "ClickUp Tarefas",
  "Newsletters em Áudio",
  "Google Drive",
  "GitHub CI & Commits",
];

const MARQUEE_ROW_2 = [
  "Base de Conhecimento AES-256",
  "Assistente Pessoal IA",
  "Modo Foco Pomodoro",
  "Busca Rápida Ctrl+K",
  "Controle de Acesso RBAC",
  "Briefing Diário em Voz",
];

const MODULES_SHOWCASE = [
  {
    tag: "Rotina",
    title: "Painel Hoje & Semana",
    problem: "Agenda, reuniões e prazos espalhados em abas diferentes logo cedo.",
    delivery: "Linha do tempo do dia, blocos livres calculados automaticamente e metas priorizadas.",
    domain: "mvasolutions.online/hoje",
    pills: ["Agenda ao vivo", "Foco 25 min", "Carga semanal"],
  },
  {
    tag: "Comunicação",
    title: "Triagem & Newsletters em Áudio",
    problem: "Caixa de entrada barulhenta escondendo e-mails críticos e boletins diários.",
    delivery: "Filas por prioridade, destaques personalizados (ex.: Projeto KES) e player de voz.",
    domain: "mvasolutions.online/emails",
    pills: ["Ação", "Financeiro", "Resumo 30s IA"],
  },
  {
    tag: "Workspace",
    title: "Base de Conhecimento & GitHub",
    problem: "Decisões de projeto, aprendizados e status de deploy perdidos em conversas.",
    delivery: "Repositório cifrado AES-256 por projeto com Top 3 lições, busca global e CI ao vivo.",
    domain: "mvasolutions.online/conhecimento",
    pills: ["Cifrada AES-256", "Top 3 lições", "Status CI"],
  },
];

const STEPS = [
  {
    num: "01",
    title: "Conecte sua Conta Google",
    desc: "Autenticação OAuth 2.0 segura. Você escolhe o acesso e pode revogar a qualquer momento.",
  },
  {
    num: "02",
    title: "Sincronize agenda e filas",
    desc: "O MY-VIEW organiza seus compromissos do dia, e-mails críticos, newsletters e entregas do ClickUp.",
  },
  {
    num: "03",
    title: "Priorize com IA e voz",
    desc: "Ouça seus resumos diários, gere rascunhos inteligentes e filtre por categorias de destaque.",
  },
  {
    num: "04",
    title: "Execute com privacidade",
    desc: "Corpos de e-mail nunca são salvos em banco de dados e o painel administrativo controla cada tela.",
  },
];

function GoogleSignInButton({
  label = "Entrar com Google",
  className = "btn btn-primary lp-btn-sheen spring-btn min-h-12 rounded-full px-6 text-[15px]",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <form
      action={async () => {
        "use server";
        await signIn("google", { redirectTo: "/" });
      }}
    >
      <button type="submit" className={className}>
        <span>{label}</span>
        <svg
          className="arrow-nudge"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
    </form>
  );
}

export default function PublicHome() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      {/* Cabeçalho fixo translúcido */}
      <header className="sticky top-0 z-40 border-b border-line bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex min-h-[74px] w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/" className="no-underline" aria-label="MY-VIEW · MVA Solutions">
            <MvaBrand />
          </Link>

          <nav aria-label="Principal" className="flex items-center gap-4 text-sm sm:gap-7">
            <a href="#recursos" className="hidden font-medium text-mute no-underline transition-colors hover:text-ink md:inline">
              Recursos
            </a>
            <a href="#modulos" className="hidden font-medium text-mute no-underline transition-colors hover:text-ink md:inline">
              Módulos
            </a>
            <a href="#como-funciona" className="hidden font-medium text-mute no-underline transition-colors hover:text-ink lg:inline">
              Como funciona
            </a>
            <Link href="/privacidade" className="hidden font-medium text-mute no-underline transition-colors hover:text-ink sm:inline">
              Privacidade
            </Link>
            <Link href="/login" className="btn btn-primary lp-btn-sheen spring-btn min-h-10 rounded-full px-5 text-sm no-underline">
              Entrar
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* 1 · HERO EDITORIAL COM CHIPS FLUTUANTES + SHOWCASE INTERATIVO */}
        <section id="inicio" className="relative isolate overflow-x-clip pt-14 pb-8 sm:pt-20 md:pt-24">
          {/* Halo radial suave MVA */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[760px]"
            style={{
              background:
                "radial-gradient(62% 52% at 50% 6%, color-mix(in srgb, var(--primary) 14%, transparent) 0%, transparent 72%)",
            }}
          />

          {/* Chips flutuantes laterais (desktop) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-14 z-10 mx-auto hidden h-[520px] max-w-[1380px] xl:block">
            <div className="lp-float-chip absolute left-6 top-6 flex items-center gap-2.5 rounded-2xl border border-line bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-ink shadow-[var(--shadow)] backdrop-blur-sm">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
              </span>
              Agenda sincronizada
            </div>

            <div
              className="lp-float-chip absolute right-6 top-10 flex items-center gap-2.5 rounded-2xl border border-line bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-ink shadow-[var(--shadow)] backdrop-blur-sm"
              style={{ animationDelay: "-2.4s" }}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 6h18v12H3zM3 7l9 6 9-6" />
                </svg>
              </span>
              Triagem inteligente
            </div>

            <div
              className="lp-float-chip absolute left-10 bottom-16 flex items-center gap-2.5 rounded-2xl border border-line bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-ink shadow-[var(--shadow)] backdrop-blur-sm"
              style={{ animationDelay: "-4.1s" }}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
              </span>
              Newsletters em áudio
            </div>

            <div
              className="lp-float-chip absolute right-10 bottom-12 flex items-center gap-2.5 rounded-2xl border border-line bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-ink shadow-[var(--shadow)] backdrop-blur-sm"
              style={{ animationDelay: "-1.3s" }}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              Base cifrada AES-256
            </div>
          </div>

          <div className="relative z-20 mx-auto w-full max-w-[1200px] px-4 text-center sm:px-8">
            <span className="kicker">MVA Solutions · MY-VIEW</span>

            <h1
              aria-label="Sua rotina executiva em um só painel."
              className="mx-auto mt-5 max-w-[14ch] font-display text-[clamp(2.7rem,7.2vw,6rem)] font-extrabold leading-[0.96] tracking-[-0.045em] text-ink"
            >
              {HERO_WORDS.map((word, idx) => (
                <span key={`${word}-${idx}`} className="lp-word mr-[0.22em] last:mr-0" aria-hidden="true">
                  <span style={{ animationDelay: `${idx * 70}ms` }}>{word}</span>
                </span>
              ))}
            </h1>

            <p className="mx-auto mt-6 max-w-[54ch] text-base leading-relaxed text-mute sm:text-lg">
              O <strong className="font-semibold text-ink">MY-VIEW</strong> conecta sua Conta Google ao seu ritmo de trabalho: agenda, triagem de e-mails com IA, newsletters em áudio, entregas do ClickUp e base de conhecimento privada em uma única interface.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <GoogleSignInButton />
              <a
                href="#modulos"
                className="btn spring-btn min-h-12 rounded-full border-line-strong bg-card px-6 text-[15px] text-ink no-underline hover:bg-primary-soft"
              >
                Explorar módulos
              </a>
            </div>

            {/* Janela interativa do produto */}
            <LandingShowcase />
          </div>
        </section>

        {/* 2 · FAIXA EDITORIAL DE NÚMEROS */}
        <section aria-label="Números do MY-VIEW" className="mx-auto w-full max-w-[1200px] px-4 pt-16 sm:px-8 md:pt-24">
          <div className="grid grid-cols-2 border-t-2 border-ink md:grid-cols-4">
            {[
              { num: 10, suffix: "", desc: "módulos integrados para governar sua rotina" },
              { num: 1, suffix: "", desc: "login seguro com sua Conta Google (OAuth 2.0)" },
              { num: 0, suffix: "", desc: "corpos de e-mail armazenados em banco de dados" },
              { num: 30, suffix: "s", desc: "para ouvir o resumo em áudio das suas newsletters" },
            ].map((item, idx) => (
              <Reveal
                key={item.desc}
                delay={idx * 70}
                className={`border-b border-line py-7 md:border-b-0 md:py-9 ${
                  idx % 2 === 1 ? "border-l border-line pl-5 md:pl-7" : "pr-4 md:pr-6"
                } ${idx >= 2 ? "md:border-l md:border-line md:pl-7" : ""}`}
              >
                <div className="font-display text-[clamp(3.2rem,7.2vw,6.2rem)] font-extrabold leading-[0.88] tracking-[-0.06em] text-ink tabular-nums">
                  <AnimatedNumber value={item.num} suffix={item.suffix} />
                </div>
                <p className="m-0 mt-3 max-w-[18ch] text-sm leading-snug text-mute">{item.desc}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 3 · RECURSOS EM BENTO GRID ASSIMÉTRICO */}
        <section id="recursos" className="mx-auto w-full max-w-[1200px] px-4 pt-20 sm:px-8 md:pt-28">
          <Reveal className="mb-10 max-w-2xl">
            <span className="kicker">Recursos principais</span>
            <h2 className="m-0 mt-3 font-display text-[clamp(2rem,4.6vw,3.8rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-ink">
              Menos abas abertas. Mais clareza para decidir.
            </h2>
            <p className="m-0 mt-4 text-base leading-relaxed text-mute">
              Cada módulo foi desenhado para responder rápido ao que importa agora, mantendo controle total sobre seus dados e permissões.
            </p>
          </Reveal>

          <div className="grid gap-5 lg:grid-cols-3">
            {/* Card 1: Grande (2 colunas) */}
            <Reveal className="lg:col-span-2">
              <SpotlightCard className="bento-card flex h-full flex-col gap-5 rounded-[26px] border border-line bg-card p-6 sm:p-8">
                <div className="flex flex-col gap-2">
                  <h3 className="m-0 font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
                    Triagem inteligente de E-mails
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-mute sm:text-base">
                    Separe automaticamente o que exige ação, financeiro, trabalho e projetos prioritários com atalhos de teclado.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-bg p-4">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-xl p-3" style={{ background: "var(--k-acao)", color: "var(--kt-acao)" }}>
                      <div className="font-display text-xl font-bold leading-none">Ação</div>
                      <div className="mt-1 text-[11px] opacity-80">Prioridade máxima</div>
                    </div>
                    <div className="rounded-xl p-3" style={{ background: "var(--k-financeiro)", color: "var(--kt-financeiro)" }}>
                      <div className="font-display text-xl font-bold leading-none">Financeiro</div>
                      <div className="mt-1 text-[11px] opacity-80">Vencimentos & notas</div>
                    </div>
                    <div className="rounded-xl p-3" style={{ background: "var(--k-trabalho)", color: "var(--kt-trabalho)" }}>
                      <div className="font-display text-xl font-bold leading-none">Trabalho</div>
                      <div className="mt-1 text-[11px] opacity-80">Equipes & clientes</div>
                    </div>
                    <div className="rounded-xl p-3" style={{ background: "#C4B5FD", color: "#1E103C" }}>
                      <div className="font-display text-xl font-bold leading-none">+ Destaque</div>
                      <div className="mt-1 text-[11px] opacity-80">Projetos customizados</div>
                    </div>
                  </div>
                </div>

                <dl className="m-0 mt-auto grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-ink">Resultado</dt>
                    <dd className="m-0 mt-0.5 text-mute">Você enxerga em segundos só os e-mails que realmente precisam de você.</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">Privacidade</dt>
                    <dd className="m-0 mt-0.5 text-mute">Apenas metadados são indexados; o corpo completo permanece no Gmail.</dd>
                  </div>
                </dl>
              </SpotlightCard>
            </Reveal>

            {/* Card 2: 1 coluna */}
            <Reveal delay={80}>
              <SpotlightCard className="bento-card flex h-full flex-col gap-5 rounded-[26px] border border-line bg-card p-6 sm:p-8">
                <div className="flex flex-col gap-2">
                  <h3 className="m-0 font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
                    Agenda & Foco Diário
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-mute">
                    Reuniões do Google Agenda combinadas com blocos livres e timer Pomodoro na barra lateral.
                  </p>
                </div>

                <div className="flex flex-col gap-2 rounded-2xl border border-line bg-bg p-4 text-xs font-medium text-ink">
                  <span className="rounded-xl border border-line bg-card px-3 py-2.5">Reunião sincronizada da Agenda</span>
                  <span className="ml-4 rounded-xl border border-line bg-card px-3 py-2.5">
                    <span className="mr-1.5 text-primary">↳</span>Bloco livre calculado automaticamente
                  </span>
                  <span className="ml-8 rounded-xl border border-line bg-card px-3 py-2.5">
                    <span className="mr-1.5 text-primary">↳</span>Ciclo de foco 25 min iniciado
                  </span>
                </div>

                <dl className="m-0 mt-auto grid gap-3 border-t border-line pt-4 text-sm">
                  <div>
                    <dt className="font-semibold text-ink">Resultado</dt>
                    <dd className="m-0 mt-0.5 text-mute">Menos troca de contexto entre calendário, lista de tarefas e e-mail.</dd>
                  </div>
                </dl>
              </SpotlightCard>
            </Reveal>

            {/* Card 3: Full-width (3 colunas divididas) */}
            <Reveal delay={120} className="lg:col-span-3">
              <SpotlightCard className="bento-card grid gap-6 rounded-[26px] border border-line bg-card p-6 sm:p-8 lg:grid-cols-2 lg:items-center lg:gap-12">
                <div className="flex flex-col gap-4">
                  <h3 className="m-0 font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
                    Newsletters em Áudio, Assistente IA & Controle RBAC
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-mute sm:text-base">
                    Ouça seus boletins diários de IA e Geopolítica separados por categoria, dite tarefas por voz e gerencie exatamente quais telas cada usuário pode acessar.
                  </p>
                  <dl className="m-0 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="font-semibold text-ink">Produtividade ativa</dt>
                      <dd className="m-0 mt-0.5 text-mute">Player global flutuante acompanha você enquanto navega pelo portal.</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-ink">Governança</dt>
                      <dd className="m-0 mt-0.5 text-mute">Painel administrativo dedicado para liberar ou restringir módulos por e-mail.</dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap gap-2.5 rounded-2xl border border-line bg-bg p-5">
                  {[
                    "Resumo Diário de IA",
                    "Resumo Geo Político",
                    "Resumo 30s com IA",
                    "Mini-player flutuante",
                    "Ditar rápido (Alt+D)",
                    "Assistente (Ctrl+J)",
                    "Busca rápida (Ctrl+K)",
                    "Painel Admin RBAC",
                  ].map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink shadow-[var(--shadow-sm)]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </SpotlightCard>
            </Reveal>
          </div>

          {/* CTA intermediário */}
          <Reveal className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-line bg-card p-6 shadow-[var(--shadow-sm)]">
            <p className="m-0 max-w-xl font-display text-lg font-bold tracking-tight text-ink">
              Quer ver como seus e-mails, agenda e entregas ficam organizados no MY-VIEW?
            </p>
            <GoogleSignInButton label="Acessar com Google" />
          </Reveal>

          {/* Marquee duplo de integrações */}
          <div className="mt-16 md:mt-24">
            <h3 className="m-0 max-w-[18ch] font-display text-2xl font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-3xl">
              Todos os seus canais operando no mesmo ritmo.
            </h3>

            <div className="lp-marquee-mask mt-7 flex flex-col gap-3.5 overflow-hidden" aria-label="Integrações e recursos">
              <div className="lp-marquee-track">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex gap-3.5 pr-3.5">
                    {MARQUEE_ROW_1.map((item, idx) => (
                      <span
                        key={`${dup}-${item}`}
                        className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-2xl border border-line bg-card px-5 py-3 text-sm font-semibold text-ink"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: idx % 3 === 0 ? "var(--primary)" : idx % 3 === 1 ? "var(--mva-blue-light)" : "var(--ink)" }}
                          aria-hidden="true"
                        />
                        {item}
                      </span>
                    ))}
                  </div>
                ))}
              </div>

              <div className="lp-marquee-track lp-reverse">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex gap-3.5 pr-3.5">
                    {MARQUEE_ROW_2.map((item, idx) => (
                      <span
                        key={`${dup}-${item}`}
                        className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-2xl border border-line bg-card px-5 py-3 text-sm font-semibold text-ink"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: idx % 3 === 0 ? "var(--mva-blue-light)" : idx % 3 === 1 ? "var(--ink)" : "var(--primary)" }}
                          aria-hidden="true"
                        />
                        {item}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4 · MÓDULOS EM 3 COLUNAS COM MOCKUPS */}
        <section id="modulos" className="mx-auto w-full max-w-[1200px] px-4 pt-20 sm:px-8 md:pt-28">
          <Reveal className="mb-10 max-w-2xl">
            <span className="kicker">Módulos do portal</span>
            <h2 className="m-0 mt-3 font-display text-[clamp(2rem,4.6vw,3.8rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-ink">
              Do primeiro e-mail à entrega final.
            </h2>
            <p className="m-0 mt-4 text-base leading-relaxed text-mute">
              Navegação agrupada em categorias retráteis para você manter em tela apenas o que faz parte da sua rotina.
            </p>
          </Reveal>

          <div className="grid gap-5 lg:grid-cols-3">
            {MODULES_SHOWCASE.map((mod, idx) => (
              <Reveal key={mod.title} delay={idx * 70}>
                <article className="group flex h-full flex-col overflow-hidden rounded-[26px] border border-line bg-card transition-all duration-300 hover:border-primary/40 hover:shadow-[var(--shadow)]">
                  <div className="border-b border-line bg-bg px-5 pt-5">
                    <div className="overflow-hidden rounded-t-2xl border border-b-0 border-line bg-card transition-transform duration-500 ease-out group-hover:-translate-y-1.5">
                      <div className="flex items-center gap-1.5 border-b border-line px-3.5 py-2.5">
                        <i className="h-2 w-2 rounded-full bg-line-strong" />
                        <i className="h-2 w-2 rounded-full bg-line-strong" />
                        <i className="h-2 w-2 rounded-full bg-line-strong" />
                        <span className="ml-auto font-mono text-[10px] text-mute">{mod.domain}</span>
                      </div>
                      <div className="flex flex-col gap-2.5 p-4">
                        <div className="font-display text-sm font-bold text-ink">{mod.title}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {mod.pills.map((pill) => (
                            <span key={pill} className="chip chip-blue text-[10px]">
                              {pill}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-4 p-6">
                    <span className="w-fit rounded-full border border-line-strong px-3 py-0.5 text-xs font-semibold text-mute">
                      {mod.tag}
                    </span>
                    <h3 className="m-0 font-display text-xl font-bold tracking-tight text-ink">{mod.title}</h3>
                    <dl className="m-0 mt-auto grid gap-3 border-t border-line pt-4 text-sm">
                      <div>
                        <dt className="font-semibold text-ink">Desafio</dt>
                        <dd className="m-0 mt-0.5 text-mute">{mod.problem}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-ink">No MY-VIEW</dt>
                        <dd className="m-0 mt-0.5 text-mute">{mod.delivery}</dd>
                      </div>
                    </dl>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 5 · COMO FUNCIONA (4 ETAPAS) */}
        <section id="como-funciona" className="mx-auto w-full max-w-[1200px] px-4 pt-20 sm:px-8 md:pt-28">
          <Reveal className="mb-10 max-w-2xl">
            <span className="kicker">Como funciona</span>
            <h2 className="m-0 mt-3 font-display text-[clamp(2rem,4.6vw,3.8rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-ink">
              Um caminho simples, sem surpresas.
            </h2>
          </Reveal>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, idx) => (
              <Reveal key={step.num} delay={idx * 65}>
                <SpotlightCard className="bento-card flex h-full flex-col gap-3 rounded-[24px] border border-line bg-card p-6">
                  <span className="font-display text-3xl font-extrabold tracking-tight text-primary tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="m-0 font-display text-lg font-bold tracking-tight text-ink">{step.title}</h3>
                  <p className="m-0 text-sm leading-relaxed text-mute">{step.desc}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 6 · CTA FINAL ESCURO (TINTA MVA) */}
        <section id="comecar" className="mx-auto w-full max-w-[1200px] px-4 py-20 sm:px-8 md:py-28">
          <Reveal>
            <div className="theme-ink relative overflow-hidden rounded-[30px] border border-line p-8 text-center shadow-[0_24px_60px_rgba(11,18,32,0.22)] sm:p-14">
              <div className="dot-grid pointer-events-none absolute inset-0 opacity-35" aria-hidden="true" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
                style={{ background: "radial-gradient(circle, var(--primary) 0%, transparent 70%)" }}
              />
              <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-5">
                <span className="kicker">Comece agora</span>
                <h2 className="m-0 font-display text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-5xl">
                  Sua operação diária, organizada com método.
                </h2>
                <p className="m-0 max-w-xl text-sm leading-relaxed text-mute sm:text-base">
                  Entre com sua Conta Google para acessar o painel executivo MY-VIEW. Transparência total sobre permissões e dados.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <GoogleSignInButton />
                  <Link
                    href="/privacidade"
                    className="btn spring-btn min-h-12 rounded-full border-line-strong bg-transparent px-6 text-[15px] text-ink no-underline hover:bg-card"
                  >
                    Como seus dados são usados
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Rodapé limpo */}
      <footer className="border-t border-line bg-card py-8">
        <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-mute sm:px-8">
          <div className="flex items-center gap-3">
            <MvaMark className="h-4 w-auto" />
            <span>MY-VIEW · MVA Solutions · Painel executivo de produtividade</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacidade" className="text-mute no-underline transition-colors hover:text-ink">
              Política de Privacidade
            </Link>
            <Link href="/termos" className="text-mute no-underline transition-colors hover:text-ink">
              Termos de Serviço
            </Link>
            <a href="#inicio" className="font-semibold text-ink no-underline transition-colors hover:text-primary">
              Voltar ao topo ↑
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
