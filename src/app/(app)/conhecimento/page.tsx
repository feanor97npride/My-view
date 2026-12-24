import { BentoCard } from "@/components/ui";
import { canOpenPage } from "@/lib/api-guard";
import { ultimaSemana } from "@/lib/kb";
import { carregarBase } from "@/lib/kb-store";
import ConhecimentoHub, { type ProjectSummary } from "./conhecimento-hub";

export const dynamic = "force-dynamic";
export const metadata = { title: "Base de Conhecimento Interna" };

export default async function ConhecimentoPage() {
  if (!(await canOpenPage("/conhecimento"))) return null;
  const { base, erro } = carregarBase();

  if (erro) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8">
        <header className="flex flex-col gap-1.5">
          <span className="kicker">Base de Conhecimento · MVA Solutions</span>
          <h1 className="m-0 font-display text-3xl font-bold tracking-tight">Base de Conhecimento Interna</h1>
        </header>
        <BentoCard className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip chip-amber">Configuração pendente</span>
          </div>
          <p className="m-0 text-sm text-ink">{erro}</p>
        </BentoCard>
      </main>
    );
  }

  const summaries: ProjectSummary[] = base.projetos.map((projeto) => {
    const entradas = base.entradas.filter((e) => e.projeto === projeto.id);
    const semanas = base.semanas.filter((s) => s.projeto === projeto.id);
    const alto = entradas.filter((e) => e.impacto === "alto").length;
    const medio = entradas.filter((e) => e.impacto === "medio").length;
    const baixo = entradas.filter((e) => e.impacto === "baixo").length;

    const temaCount = new Map<string, number>();
    for (const e of entradas) {
      temaCount.set(e.tema, (temaCount.get(e.tema) ?? 0) + 1);
    }
    const topTemas = [...temaCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([tema, count]) => ({ tema, count }));

    const destaqueLicao = base.top3[projeto.id]?.licoes?.[0] ?? null;
    const ultimaEntrada = [...entradas].sort((a, b) => b.data.localeCompare(a.data))[0];

    return {
      projeto,
      totalEntradas: entradas.length,
      alto,
      medio,
      baixo,
      totalSemanas: semanas.length,
      ultimaConsolidacao: ultimaSemana(base, projeto.id),
      topTemas,
      destaqueLicao,
      ultimoAprendizado: ultimaEntrada?.aprendizado ?? null,
    };
  });

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8">
      <ConhecimentoHub
        summaries={summaries}
        entradas={base.entradas}
        totalSemanas={base.semanas.length}
        atualizadoEm={base.atualizadoEm}
      />
    </main>
  );
}
