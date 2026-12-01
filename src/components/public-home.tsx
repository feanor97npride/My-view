import Link from "next/link";
import LandingShowcase from "@/components/landing-showcase";
import { MvaBrand, MvaMark } from "@/components/mva-brand";
import { AnimatedNumber, Reveal, SpotlightCard } from "@/components/mva-motion";

const HERO_WORDS = ["Soluções", "digitais", "que", "tiram", "operação", "do", "papel."];

const CONTACT_MAILTO =
  "mailto:marcos97.lotr@gmail.com?subject=Diagn%C3%B3stico%20de%20Solu%C3%A7%C3%A3o%20Digital%20%E2%80%94%20MVA%20Solutions&body=Ol%C3%A1%2C%20gostaria%20de%20conversar%20sobre%20um%20projeto%20com%20a%20MVA%20Solutions.";

const MARQUEE_ROW_1 = [
  "Sites & Landing Pages",
  "Sistemas Web Sob Medida",
  "Automações com IA",
  "Portais Executivos",
  "Governança Digital",
  "Dashboards em Tempo Real",
];

const MARQUEE_ROW_2 = [
  "Integrações Google Workspace",
  "Fluxos ClickUp & CRM",
  "Bases de Conhecimento AES-256",
  "Controle de Acesso RBAC",
  "Agentes de Voz & Briefing IA",
  "Deploy Contínuo em Nuvem",
];

const CASES = [
  {
    tag: "Sistema sob medida",
    title: "Cockpit Executivo & Triagem com IA",
    problem: "Agenda, e-mails críticos, tarefas e boletins diários dispersos em dezenas de abas.",
    delivery: "Portal privado integrado ao Google Workspace e ClickUp com triagem inteligente, voz e controle RBAC (Case MY-VIEW).",
    domain: "mvasolutions.online",
    pills: ["Google Workspace", "Triagem IA", "RBAC"],
  },
  {
    tag: "Governança & Dados",
    title: "Base de Conhecimento & Governança Digital",
    problem: "Decisões de consultoria, riscos e aprendizados de projetos perdidos em atas soltas.",
    delivery: "Repositório cifrado AES-256 por projeto com busca global instantânea, filtros dinâmicos e Top 3 lições.",
    domain: "governanca · mvasolutions",
    pills: ["Cifrada AES-256", "Busca global", "Indicadores"],
  },
  {
    tag: "Presença Digital",
    title: "Sites & Landing Pages de Alta Conversão",
    problem: "Empresas com boa entrega técnica, mas com páginas lentas ou confusas para novos clientes.",
    delivery: "Experiência editorial rápida, responsiva, com animações fluidas, SEO técnico e fluxo direto para contato.",
    domain: "suaempresa.com.br",
    pills: ["Alta performance", "SEO técnico", "Responsivo"],
  },
];

const STEPS = [
  {
    num: "01",
    title: "Conversa e diagnóstico",
    desc: "Entendemos seu gargalo operacional ou objetivo comercial antes de propor qualquer tecnologia.",
  },
  {
    num: "02",
    title: "Escopo claro e protótipo",
    desc: "Definimos exatamente o que entra na primeira entrega, prazos e critérios de resultado — sem surpresas.",
  },
  {
    num: "03",
    title: "Construção iterativa",
    desc: "Você acompanha a evolução em ambiente real com validações rápidas de visual, fluxo e integrações.",
  },
  {
    num: "04",
    title: "Entrega no ar e evolução",
    desc: "Publicação segura em nuvem, documentação organizada e base pronta para crescer com o negócio.",
  },
];

export default function PublicHome() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      {/* Cabeçalho fixo translúcido */}
      <header className="sticky top-0 z-40 border-b border-line bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex min-h-[74px] w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/" className="no-underline" aria-label="MVA Solutions">
            <MvaBrand />
          </Link>

          <nav aria-label="Principal" className="flex items-center gap-3 text-sm sm:gap-6">
            <a href="#servicos" className="hidden font-medium text-mute no-underline transition-colors hover:text-ink md:inline">
              Serviços
            </a>
            <a href="#solucoes" className="hidden font-medium text-mute no-underline transition-colors hover:text-ink md:inline">
              Soluções
            </a>
            <a href="#como-funciona" className="hidden font-medium text-mute no-underline transition-colors hover:text-ink lg:inline">
              Como funciona
            </a>
            <Link
              href="/login"
              className="btn spring-btn min-h-9 rounded-full border-line-strong bg-bg px-3.5 text-xs font-semibold text-ink no-underline hover:bg-primary-soft sm:min-h-10 sm:px-4 sm:text-sm"
            >
              Portal MY-VIEW
            </Link>
            <a
              href="#contato"
              className="btn btn-primary lp-btn-sheen spring-btn hidden min-h-10 rounded-full px-5 text-sm no-underline sm:inline-flex"
            >
              Falar com a MVA
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* 1 · HERO EDITORIAL — VITRINE DE SERVIÇOS E SOLUÇÕES MVA */}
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
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M3 9h18" />
                </svg>
              </span>
              Sites & Landing Pages
            </div>

            <div
              className="lp-float-chip absolute right-6 top-10 flex items-center gap-2.5 rounded-2xl border border-line bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-ink shadow-[var(--shadow)] backdrop-blur-sm"
              style={{ animationDelay: "-2.4s" }}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                </svg>
              </span>
              Automações com IA
            </div>

            <div
              className="lp-float-chip absolute left-10 bottom-16 flex items-center gap-2.5 rounded-2xl border border-line bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-ink shadow-[var(--shadow)] backdrop-blur-sm"
              style={{ animationDelay: "-4.1s" }}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 6h16M4 12h16M4 18h10" />
                </svg>
              </span>
              Sistemas sob medida
            </div>

            <div
              className="lp-float-chip absolute right-10 bottom-12 flex items-center gap-2.5 rounded-2xl border border-line bg-card/95 px-3.5 py-2.5 text-xs font-semibold text-ink shadow-[var(--shadow)] backdrop-blur-sm"
              style={{ animationDelay: "-1.3s" }}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2l7 4v6c0 5-3.5 9-7 10-3.5-1-7-5-7-10V6l7-4z" />
                </svg>
              </span>
              Governança Digital
            </div>
          </div>

          <div className="relative z-20 mx-auto w-full max-w-[1200px] px-4 text-center sm:px-8">
            <span className="kicker">MVA Solutions · Engenharia & Soluções Digitais</span>

            <h1
              aria-label="Soluções digitais que tiram operação do papel."
              className="mx-auto mt-5 max-w-[14ch] font-display text-[clamp(2.7rem,7.2vw,6rem)] font-extrabold leading-[0.96] tracking-[-0.045em] text-ink"
            >
              {HERO_WORDS.map((word, idx) => (
                <span key={`${word}-${idx}`} className="lp-word mr-[0.22em] last:mr-0" aria-hidden="true">
                  <span style={{ animationDelay: `${idx * 70}ms` }}>{word}</span>
                </span>
              ))}
            </h1>

            <p className="mx-auto mt-6 max-w-[56ch] text-base leading-relaxed text-mute sm:text-lg">
              Na <strong className="font-semibold text-ink">MVA Solutions</strong>, projetamos e construímos sites de alta conversão, sistemas web sob medida, automações com IA e estruturas de governança digital — do diagnóstico inicial até a operação rodando em produção.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href="#contato"
                className="btn btn-primary lp-btn-sheen spring-btn min-h-12 rounded-full px-6 text-[15px] no-underline"
              >
                <span>Solicitar diagnóstico</span>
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
              </a>
              <a
                href="#solucoes"
                className="btn spring-btn min-h-12 rounded-full border-line-strong bg-card px-6 text-[15px] text-ink no-underline hover:bg-primary-soft"
              >
                Ver vitrine de soluções
              </a>
            </div>

            {/* Vitrine interativa de frentes de solução */}
            <LandingShowcase />
          </div>
        </section>

        {/* 2 · FAIXA EDITORIAL DE NÚMEROS */}
        <section aria-label="Pilares da MVA Solutions" className="mx-auto w-full max-w-[1200px] px-4 pt-16 sm:px-8 md:pt-24">
          <div className="grid grid-cols-2 border-t-2 border-ink md:grid-cols-4">
            {[
              { num: 4, suffix: "", desc: "frentes de atuação: sites, sistemas, IA e governança" },
              { num: 4, suffix: "", desc: "etapas objetivas, da conversa inicial à entrega no ar" },
              { num: 100, suffix: "%", desc: "soluções desenhadas sob medida para a sua operação" },
              { num: 1, suffix: "", desc: "diagnóstico inicial antes de definir o escopo" },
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
                <p className="m-0 mt-3 max-w-[19ch] text-sm leading-snug text-mute">{item.desc}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 3 · SERVIÇOS EM BENTO GRID ASSIMÉTRICO */}
        <section id="servicos" className="mx-auto w-full max-w-[1200px] px-4 pt-20 sm:px-8 md:pt-28">
          <Reveal className="mb-10 max-w-2xl">
            <span className="kicker">Serviços</span>
            <h2 className="m-0 mt-3 font-display text-[clamp(2rem,4.6vw,3.8rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-ink">
              Frentes claras para o seu negócio aparecer e operar melhor.
            </h2>
            <p className="m-0 mt-4 text-base leading-relaxed text-mute">
              Cada serviço deixa transparente o resultado esperado e o limite do escopo, para você investir no que gera impacto real.
            </p>
          </Reveal>

          <div className="grid gap-5 lg:grid-cols-3">
            {/* Card 1: Grande (2 colunas) */}
            <Reveal className="lg:col-span-2">
              <SpotlightCard className="bento-card flex h-full flex-col gap-5 rounded-[26px] border border-line bg-card p-6 sm:p-8">
                <div className="flex flex-col gap-2">
                  <h3 className="m-0 font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
                    Sites, Landing Pages & Presença Digital
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-mute sm:text-base">
                    Páginas rápidas, modernas e objetivas para posicionar sua marca, explicar sua oferta sem ruído e gerar novos contatos.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-bg p-4">
                  <div className="overflow-hidden rounded-xl border border-line bg-card">
                    <div className="flex items-center gap-1.5 border-b border-line px-3.5 py-2.5 text-[11px] text-mute">
                      <i className="h-2 w-2 rounded-full bg-line-strong" />
                      <i className="h-2 w-2 rounded-full bg-line-strong" />
                      <i className="h-2 w-2 rounded-full bg-line-strong" />
                      <span className="ml-auto font-mono">suaempresa.com.br</span>
                    </div>
                    <div className="grid gap-3 p-4">
                      <div
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 text-white"
                        style={{ background: "linear-gradient(135deg, #0B1220, #2563EB)" }}
                      >
                        <strong className="font-display text-base tracking-tight">
                          Sua proposta de valor, clara logo na primeira tela.
                        </strong>
                        <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#0B1220]">
                          Solicitar contato
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="h-10 rounded-lg border border-line bg-bg" />
                        <div className="h-10 rounded-lg border border-line bg-bg" />
                        <div className="h-10 rounded-lg border border-line bg-bg" />
                      </div>
                    </div>
                  </div>
                </div>

                <dl className="m-0 mt-auto grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-ink">Resultado</dt>
                    <dd className="m-0 mt-0.5 text-mute">Quem acessa entende rapidamente o que você resolve e como começar a conversa.</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">Escopo</dt>
                    <dd className="m-0 mt-0.5 text-mute">Design, desenvolvimento, SEO técnico e publicação em nuvem com domínio próprio.</dd>
                  </div>
                </dl>
              </SpotlightCard>
            </Reveal>

            {/* Card 2: 1 coluna */}
            <Reveal delay={80}>
              <SpotlightCard className="bento-card flex h-full flex-col gap-5 rounded-[26px] border border-line bg-card p-6 sm:p-8">
                <div className="flex flex-col gap-2">
                  <h3 className="m-0 font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
                    Automações & Agentes de IA
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-mute">
                    Fluxos inteligentes que tiram tarefas repetitivas das planilhas, e-mails e mensagens da equipe.
                  </p>
                </div>

                <div className="flex flex-col gap-2 rounded-2xl border border-line bg-bg p-4 text-xs font-medium text-ink">
                  <span className="rounded-xl border border-line bg-card px-3 py-2.5">Dado ou e-mail recebido</span>
                  <span className="ml-4 rounded-xl border border-line bg-card px-3 py-2.5">
                    <span className="mr-1.5 text-primary">↳</span>IA classifica, resume e valida
                  </span>
                  <span className="ml-8 rounded-xl border border-line bg-card px-3 py-2.5">
                    <span className="mr-1.5 text-primary">↳</span>Ação executada no painel / CRM
                  </span>
                </div>

                <dl className="m-0 mt-auto grid gap-3 border-t border-line pt-4 text-sm">
                  <div>
                    <dt className="font-semibold text-ink">Resultado</dt>
                    <dd className="m-0 mt-0.5 text-mute">Menos retrabalho manual e informação organizada em tempo real para decisão.</dd>
                  </div>
                </dl>
              </SpotlightCard>
            </Reveal>

            {/* Card 3: Full-width (3 colunas divididas) */}
            <Reveal delay={120} className="lg:col-span-3">
              <SpotlightCard className="bento-card grid gap-6 rounded-[26px] border border-line bg-card p-6 sm:p-8 lg:grid-cols-2 lg:items-center lg:gap-12">
                <div className="flex flex-col gap-4">
                  <h3 className="m-0 font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
                    Sistemas Sob Medida, Portais & Governança Digital
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-mute sm:text-base">
                    Desenvolvemos portais internos, painéis executivos, bases de conhecimento cifradas e frameworks de governança digital conectados às ferramentas que sua equipe já usa.
                  </p>
                  <dl className="m-0 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="font-semibold text-ink">Arquitetura sob medida</dt>
                      <dd className="m-0 mt-0.5 text-mute">Controle de acesso por perfil (RBAC), integrações seguras e performance em nuvem.</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-ink">Governança prática</dt>
                      <dd className="m-0 mt-0.5 text-mute">Ritos, indicadores e documentação viva para dar previsibilidade às entregas.</dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap gap-2.5 rounded-2xl border border-line bg-bg p-5">
                  {[
                    "Portais internos",
                    "Cockpits executivos",
                    "Governança Digital",
                    "Integração Google Workspace",
                    "ClickUp & APIs",
                    "Bases cifradas AES-256",
                    "Controle RBAC",
                    "Consultoria de processos",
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
              Não sabe qual frente faz mais sentido para o seu momento? Conte sua situação e indicamos o melhor caminho.
            </p>
            <a
              href={CONTACT_MAILTO}
              className="btn btn-primary lp-btn-sheen spring-btn min-h-11 rounded-full px-6 text-sm no-underline"
            >
              Conversar sobre o meu caso
            </a>
          </Reveal>

          {/* Marquee duplo de capacidades */}
          <div className="mt-16 md:mt-24">
            <h3 className="m-0 max-w-[20ch] font-display text-2xl font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-3xl">
              Tecnologia, processo e design trabalhando juntos.
            </h3>

            <div className="lp-marquee-mask mt-7 flex flex-col gap-3.5 overflow-hidden" aria-label="Capacidades e tecnologias">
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

        {/* 4 · VITRINE DE SOLUÇÕES E CASES EM 3 COLUNAS */}
        <section id="solucoes" className="mx-auto w-full max-w-[1200px] px-4 pt-20 sm:px-8 md:pt-28">
          <Reveal className="mb-10 max-w-2xl">
            <span className="kicker">Vitrine de soluções</span>
            <h2 className="m-0 mt-3 font-display text-[clamp(2rem,4.6vw,3.8rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-ink">
              Do problema operacional à entrega no ar.
            </h2>
            <p className="m-0 mt-4 text-base leading-relaxed text-mute">
              Exemplos reais do que construímos: plataformas próprias, governança de projetos e experiências web sob medida.
            </p>
          </Reveal>

          <div className="grid gap-5 lg:grid-cols-3">
            {CASES.map((item, idx) => (
              <Reveal key={item.title} delay={idx * 70}>
                <article className="group flex h-full flex-col overflow-hidden rounded-[26px] border border-line bg-card transition-all duration-300 hover:border-primary/40 hover:shadow-[var(--shadow)]">
                  <div className="border-b border-line bg-bg px-5 pt-5">
                    <div className="overflow-hidden rounded-t-2xl border border-b-0 border-line bg-card transition-transform duration-500 ease-out group-hover:-translate-y-1.5">
                      <div className="flex items-center gap-1.5 border-b border-line px-3.5 py-2.5">
                        <i className="h-2 w-2 rounded-full bg-line-strong" />
                        <i className="h-2 w-2 rounded-full bg-line-strong" />
                        <i className="h-2 w-2 rounded-full bg-line-strong" />
                        <span className="ml-auto font-mono text-[10px] text-mute">{item.domain}</span>
                      </div>
                      <div className="flex flex-col gap-2.5 p-4">
                        <div className="font-display text-sm font-bold text-ink">{item.title}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {item.pills.map((pill) => (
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
                      {item.tag}
                    </span>
                    <h3 className="m-0 font-display text-xl font-bold tracking-tight text-ink">{item.title}</h3>
                    <dl className="m-0 mt-auto grid gap-3 border-t border-line pt-4 text-sm">
                      <div>
                        <dt className="font-semibold text-ink">Desafio</dt>
                        <dd className="m-0 mt-0.5 text-mute">{item.problem}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-ink">Solução entregue</dt>
                        <dd className="m-0 mt-0.5 text-mute">{item.delivery}</dd>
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
            <span className="kicker">Como trabalhamos</span>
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
        <section id="contato" className="mx-auto w-full max-w-[1200px] px-4 py-20 sm:px-8 md:py-28">
          <Reveal>
            <div className="theme-ink relative overflow-hidden rounded-[30px] border border-line p-8 text-center shadow-[0_24px_60px_rgba(11,18,32,0.22)] sm:p-14">
              <div className="dot-grid pointer-events-none absolute inset-0 opacity-35" aria-hidden="true" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
                style={{ background: "radial-gradient(circle, var(--primary) 0%, transparent 70%)" }}
              />
              <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-5">
                <span className="kicker">Vamos construir juntos</span>
                <h2 className="m-0 font-display text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-5xl">
                  Conte o que você precisa tirar do papel.
                </h2>
                <p className="m-0 max-w-xl text-sm leading-relaxed text-mute sm:text-base">
                  Seja uma landing page, uma automação com IA, um portal interno ou governança digital — começamos com uma conversa objetiva para mapear o melhor caminho.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href={CONTACT_MAILTO}
                    className="btn btn-primary lp-btn-sheen spring-btn min-h-12 rounded-full px-6 text-[15px] no-underline"
                  >
                    <span>Falar por e-mail</span>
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
                  </a>
                  <Link
                    href="/login"
                    className="btn spring-btn min-h-12 rounded-full border-line-strong bg-transparent px-6 text-[15px] text-ink no-underline hover:bg-card"
                  >
                    Acessar Portal MY-VIEW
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
            <span>MVA Solutions · Engenharia, Automação e Soluções Digitais</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/login" className="text-mute no-underline transition-colors hover:text-ink">
              Portal MY-VIEW
            </Link>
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
