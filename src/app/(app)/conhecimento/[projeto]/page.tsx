import Link from "next/link";
import { notFound } from "next/navigation";
import { BentoCard } from "@/components/ui";
import { canOpenPage } from "@/lib/api-guard";
import { carregarBase } from "@/lib/kb-store";
import AprendizadosView from "./aprendizados-view";

export const dynamic = "force-dynamic";

export default async function ProjetoConhecimentoPage({
  params,
}: {
  params: Promise<{ projeto: string }>;
}) {
  if (!(await canOpenPage("/conhecimento"))) return null;
  const { projeto: projetoId } = await params;
  const { base, erro } = carregarBase();

  if (erro) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8">
        <nav aria-label="Trilha" className="text-sm text-mute">
          <Link href="/conhecimento" className="btn spring-btn inline-flex items-center gap-1.5 min-h-9 px-3 text-xs no-underline">
            ← Base de Conhecimento
          </Link>
        </nav>
        <BentoCard className="flex flex-col gap-3">
          <span className="chip chip-amber w-fit">Configuração pendente</span>
          <p className="m-0 text-sm text-ink">{erro}</p>
        </BentoCard>
      </main>
    );
  }

  const projeto = base.projetos.find((p) => p.id === projetoId);
  if (!projeto) {
    notFound();
  }

  const entradas = base.entradas.filter((e) => e.projeto === projeto.id);
  const semanas = base.semanas.filter((s) => s.projeto === projeto.id);
  const top3 = base.top3[projeto.id]?.licoes ?? [];
  const subtitle = [projeto.cliente, projeto.descricao].filter(Boolean).join(" · ");

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8">
      <header className="relative overflow-hidden rounded-[26px] border border-line bg-card p-6 shadow-[var(--shadow-sm)] md:p-7">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--primary) 0%, transparent 70%)" }}
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-3">
          <nav aria-label="Trilha" className="flex flex-wrap items-center gap-2 text-xs text-mute">
            <Link
              href="/conhecimento"
              className="spring-btn inline-flex items-center gap-1.5 rounded-full border border-line bg-bg px-3 py-1 font-semibold text-ink no-underline transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary-ink"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              Base de Conhecimento
            </Link>
            <span aria-hidden="true" className="opacity-50">/</span>
            <span className="font-semibold text-primary-ink">{projeto.nome}</span>
          </nav>

          <div className="flex flex-col gap-1">
            <span className="kicker">Aprendizados do projeto</span>
            <h1 className="m-0 font-display text-3xl font-bold tracking-tight text-ink md:text-4xl">
              {projeto.nome}
            </h1>
            {subtitle && <p className="m-0 text-sm leading-relaxed text-mute md:text-[15px]">{subtitle}</p>}
          </div>
        </div>
      </header>

      <AprendizadosView entradas={entradas} semanas={semanas} top3={top3} />
    </main>
  );
}
