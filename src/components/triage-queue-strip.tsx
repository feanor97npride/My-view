"use client";

import { fill, label, type CategoryView } from "@/components/triage-ui";
import type { CustomCategory } from "@/lib/email-rules";
import { FILAS, filaOf, type TriItem } from "@/lib/triage";

type Props = {
  customList: CustomCategory[];
  view: CategoryView;
  count: (id: string) => number | null;
  focus: TriItem | null;
  filtro: string | null;
  onFilter: (id: string | null) => void;
  onManage: () => void;
};

// One tile per queue, then the user's highlight categories. Clicking a tile filters the page.
export default function TriageQueueStrip({ customList, view, count, focus, filtro, onFilter, onManage }: Props) {
  return (
    <nav aria-label="Filas por categoria" className="flex gap-2.5 overflow-x-auto pb-1 md:grid md:grid-cols-4 md:overflow-visible xl:grid-cols-8">
      {FILAS.map((f, n) => {
        const c = count(f);
        const isFocus = !!focus && filaOf(focus.category) === f;
        const active = filtro === f;
        return (
          <button
            key={f}
            type="button"
            aria-pressed={active}
            onClick={() => onFilter(active ? null : f)}
            className={`spring-btn flex min-h-[88px] min-w-[118px] cursor-pointer flex-col items-start justify-between rounded-[20px] px-4 py-3 text-left md:min-w-0 ${f === "aguardando" ? "border-2 border-dashed border-line-strong" : "border-2 border-transparent"} ${c === 0 ? "opacity-60" : ""}`}
            style={{
              ...fill(f),
              ...(isFocus || active ? { borderColor: "var(--ink)", borderStyle: "solid", borderWidth: 3 } : {}),
            }}
          >
            <span className="font-display text-3xl font-bold leading-none tabular-nums">{c ?? "–"}</span>
            <span className="w-full truncate text-[13px] font-semibold">
              {label(f)} <span className="font-medium opacity-70">· {n + 1}</span>
            </span>
          </button>
        );
      })}

      {customList.map((cat, idxCustom) => {
        const c = count(cat.id);
        const isFocus = !!focus && focus.category === cat.id;
        const active = filtro === cat.id;
        const shortcutNum = FILAS.length + idxCustom + 1;
        return (
          <button
            key={cat.id}
            type="button"
            aria-pressed={active}
            onClick={() => onFilter(active ? null : cat.id)}
            className={`spring-btn flex min-h-[88px] min-w-[126px] cursor-pointer flex-col items-start justify-between rounded-[20px] border-2 border-transparent px-4 py-3 text-left md:min-w-0 ${c === 0 ? "opacity-75" : ""}`}
            style={{
              ...view.tileFill(cat.id),
              ...(isFocus || active ? { borderColor: "var(--ink)", borderStyle: "solid", borderWidth: 3 } : {}),
            }}
          >
            <span className="font-display text-3xl font-bold leading-none tabular-nums">{c ?? 0}</span>
            <span className="w-full truncate text-[13px] font-semibold" title={cat.label}>
              {cat.label}
              {shortcutNum <= 9 && <span className="font-medium opacity-70"> · {shortcutNum}</span>}
            </span>
          </button>
        );
      })}

      <button
        type="button"
        onClick={onManage}
        title="Adicionar ou gerenciar categorias de destaque (ex: Projeto KES)"
        className="spring-btn flex min-h-[88px] min-w-[118px] cursor-pointer flex-col items-start justify-between rounded-[20px] border-2 border-dashed border-line-strong bg-card/80 px-4 py-3 text-left text-mute transition-colors hover:border-primary hover:bg-primary-soft/50 hover:text-primary-ink md:min-w-0"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full border border-current text-lg font-bold leading-none">+</span>
        <span className="text-[13px] font-semibold">Destaque</span>
      </button>
    </nav>
  );
}
