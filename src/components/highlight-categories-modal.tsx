"use client";

import { useState } from "react";
import type { CustomCategory } from "@/lib/email-rules";
import { CUSTOM_TILE_STYLE } from "@/lib/tile-style";

export default function HighlightCategoriesModal({
  categories,
  countOf,
  onClose,
  onChange,
  onAdded,
  onRemoved,
}: {
  categories: CustomCategory[];
  countOf: (id: string) => number;
  onClose: () => void;
  onChange: (next: CustomCategory[]) => void;
  onAdded: (name: string) => void;
  onRemoved: (id: string, name: string) => void;
}) {
  const [newCatName, setNewCatName] = useState("");
  const [newCatChip, setNewCatChip] = useState("chip-violet");
  const [newCatMatch, setNewCatMatch] = useState("");
  const [savingCat, setSavingCat] = useState(false);
  const [catModalError, setCatModalError] = useState<string | null>(null);

  const addHighlightCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatModalError(null);
    const trimmed = newCatName.trim();
    if (trimmed.length < 2) {
      setCatModalError("Digite um nome com pelo menos 2 caracteres.");
      return;
    }
    setSavingCat(true);
    try {
      const res = await fetch("/api/emails/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          label: trimmed,
          chip: newCatChip,
          queue: "trabalho",
          match: newCatMatch.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        categories?: CustomCategory[];
        createdId?: string;
        warning?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setCatModalError(data.error ?? "Não foi possível salvar a categoria.");
        return;
      }
      if (Array.isArray(data.categories)) onChange(data.categories);
      setNewCatName("");
      setNewCatMatch("");
      if (data.warning) {
        setCatModalError(data.warning);
      } else {
        onClose();
        onAdded(trimmed);
      }
    } catch {
      setCatModalError("Falha de conexão ao salvar categoria.");
    } finally {
      setSavingCat(false);
    }
  };

  const deleteHighlightCategory = async (id: string, name: string) => {
    setCatModalError(null);
    setSavingCat(true);
    try {
      const res = await fetch("/api/emails/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; categories?: CustomCategory[]; error?: string };
      if (!res.ok || !data.ok) {
        setCatModalError(data.error ?? "Não foi possível remover a categoria.");
        return;
      }
      if (Array.isArray(data.categories)) onChange(data.categories);
      onRemoved(id, name);
    } catch {
      setCatModalError("Falha de conexão ao remover categoria.");
    } finally {
      setSavingCat(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cat-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="kb-card-enter flex max-h-[90vh] w-full max-w-lg flex-col gap-5 overflow-y-auto rounded-[26px] border border-line-strong bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="kicker">Triagem · E-mails</span>
            <h2 id="cat-modal-title" className="m-0 font-display text-xl font-bold text-ink">
              Categorias de destaque
            </h2>
            <p className="m-0 text-xs text-mute">
              Crie faixas coloridas no topo da triagem (ex: Projeto KES) para acompanhar projetos ou assuntos críticos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="Fechar"
            className="spring-btn flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-bg text-mute hover:text-ink"
          >
            ✕
          </button>
        </div>

        {catModalError && (
          <div role="alert" className="chip-red rounded-xl px-3.5 py-2.5 text-xs font-medium">
            {catModalError}
          </div>
        )}

        <form onSubmit={addHighlightCategory} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
            Nome da categoria
            <input
              type="text"
              required
              maxLength={40}
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Ex: Projeto KES, Diretoria, Cliente X..."
              className="min-h-11 rounded-xl border border-line-strong bg-bg px-3.5 text-sm font-normal text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-ink">Cor do destaque</span>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(CUSTOM_TILE_STYLE).map(([chipKey, st]) => {
                const selected = newCatChip === chipKey;
                return (
                  <button
                    key={chipKey}
                    type="button"
                    onClick={() => setNewCatChip(chipKey)}
                    className={`spring-btn flex cursor-pointer items-center justify-center rounded-xl px-2 py-2 text-xs font-bold transition-all ${
                      selected ? "ring-2 ring-ink ring-offset-2 ring-offset-card" : "opacity-85 hover:opacity-100"
                    }`}
                    style={{ background: st.background, color: st.color }}
                  >
                    {st.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preview do card de destaque */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-bg p-3">
            <span className="text-xs font-medium text-mute">Pré-visualização no topo:</span>
            <div
              className="flex min-h-[64px] min-w-[140px] flex-col items-start justify-between rounded-[16px] px-3.5 py-2.5"
              style={{
                background: (CUSTOM_TILE_STYLE[newCatChip] ?? CUSTOM_TILE_STYLE["chip-violet"]).background,
                color: (CUSTOM_TILE_STYLE[newCatChip] ?? CUSTOM_TILE_STYLE["chip-violet"]).color,
              }}
            >
              <span className="font-display text-xl font-bold leading-none tabular-nums">0</span>
              <span className="max-w-[140px] truncate text-xs font-semibold">
                {newCatName.trim() || "Projeto KES"}
              </span>
            </div>
          </div>

          <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
            Regra automática por domínio ou remetente <span className="font-normal text-mute">(opcional)</span>
            <input
              type="text"
              maxLength={100}
              value={newCatMatch}
              onChange={(e) => setNewCatMatch(e.target.value)}
              placeholder="Ex: origemenergia.com ou contato@kes.com.br"
              className="min-h-11 rounded-xl border border-line-strong bg-bg px-3.5 text-sm font-normal text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <span className="text-[11px] font-normal text-mute">
              Você também pode classificar qualquer e-mail manualmente pelo seletor de categoria no cartão em foco.
            </span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onClose()}
              className="btn spring-btn min-h-10 px-4 text-xs"
            >
              Fechar
            </button>
            <button
              type="submit"
              disabled={savingCat || newCatName.trim().length < 2}
              className="btn btn-primary spring-btn min-h-10 px-5 text-xs disabled:opacity-60"
            >
              {savingCat ? "Salvando…" : "Adicionar destaque"}
            </button>
          </div>
        </form>

        {categories.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <span className="text-xs font-semibold text-mute">
              Categorias de destaque ativas ({categories.length})
            </span>
            <div className="flex flex-col gap-2">
              {categories.map((c) => {
                const st = CUSTOM_TILE_STYLE[c.chip] ?? CUSTOM_TILE_STYLE["chip-violet"];
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/10"
                        style={{ background: st.background }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-semibold text-ink">{c.label}</span>
                      <span className="text-xs text-mute tabular-nums">({countOf(c.id)})</span>
                    </div>
                    <button
                      type="button"
                      disabled={savingCat}
                      onClick={() => void deleteHighlightCategory(c.id, c.label)}
                      className="btn spring-btn min-h-8 px-2.5 py-1 text-xs text-mute hover:text-ink disabled:opacity-50"
                    >
                      Remover
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
