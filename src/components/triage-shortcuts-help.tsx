"use client";

import { Kbd } from "@/components/triage-ui";

// Button that opens the list of keyboard shortcuts.
export default function TriageShortcutsHelp({ enabled, open, onToggle }: { enabled: boolean; open: boolean; onToggle: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-mute">
      {enabled ? (
        <>
          <button type="button" onClick={onToggle} aria-expanded={open} className="btn min-h-9 px-3 py-1 text-[13px]">Atalhos ( ? )</button>
          {open && (
            <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span><Kbd>A</Kbd> arquivar</span>
              <span><Kbd>G</Kbd> pôr na agenda</span>
              <span><Kbd>T</Kbd> virar tarefa</span>
              <span><Kbd>U</Kbd> desfazer</span>
              <span><Kbd>J</Kbd> <Kbd>→</Kbd> próximo</span>
              <span><Kbd>K</Kbd> <Kbd>←</Kbd> anterior</span>
              <span><Kbd>1</Kbd>–<Kbd>9</Kbd> fila</span>
              <span><Kbd>/</Kbd> buscar</span>
              <span><Kbd>R</Kbd> abrir no Gmail</span>
            </p>
          )}
        </>
      ) : (
        <span>Atalhos de teclado desativados (Configurações).</span>
      )}
    </div>
  );
}
