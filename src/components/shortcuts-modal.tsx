"use client";

import { useEffect, useState } from "react";

const SHORTCUT_GROUPS = [
  {
    title: "Navegação & Produtividade",
    items: [
      { keys: ["Ctrl", "K"], desc: "Abrir busca global unificada (telas, e-mails, conhecimento e ações)" },
      { keys: ["Ctrl", "J"], desc: "Abrir Assistente Pessoal IA" },
      { keys: ["Alt", "D"], desc: "Ditar rápido por voz" },
      { keys: ["N"], desc: "Criar nova tarefa rápida no ClickUp" },
      { keys: ["?"], desc: "Abrir / fechar este guia de atalhos" },
      { keys: ["Esc"], desc: "Fechar modais ou janelas abertas" },
    ],
  },
  {
    title: "Triagem de E-mails (/emails)",
    items: [
      { keys: ["1", "–", "9"], desc: "Filtrar rapidamente por fila ou categoria de destaque" },
      { keys: ["A"], desc: "Arquivar e-mail em foco" },
      { keys: ["G"], desc: "Pôr e-mail na agenda (Google Calendar)" },
      { keys: ["T"], desc: "Transformar e-mail em tarefa no ClickUp" },
      { keys: ["R"], desc: "Abrir conversa completa no Gmail" },
      { keys: ["U"], desc: "Desfazer última ação" },
      { keys: ["J", "/", "K"], desc: "Próximo / anterior e-mail na fila" },
    ],
  },
];

export default function ShortcutsModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        return;
      }
      if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      // On /emails, TriageBoard has its own inline ? shortcut; avoid double trigger
      if (window.location.pathname === "/emails") return;
      e.preventDefault();
      setOpen((prev) => !prev);
    };

    window.addEventListener("myview:open-shortcuts", onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("myview:open-shortcuts", onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="kb-card-enter flex max-h-[88vh] w-full max-w-xl flex-col gap-5 overflow-y-auto rounded-[26px] border border-line-strong bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="kicker">Produtividade</span>
            <h2 id="shortcuts-modal-title" className="m-0 font-display text-xl font-bold text-ink">
              Atalhos de teclado
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fechar"
            className="spring-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-line bg-bg text-mute hover:text-ink"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-2">
              <h3 className="m-0 text-xs font-bold uppercase tracking-wider text-mute">{group.title}</h3>
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {group.items.map((item) => (
                  <li
                    key={item.desc}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg px-3 py-2 text-xs"
                  >
                    <span className="text-ink">{item.desc}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k, idx) =>
                        k === "–" || k === "/" ? (
                          <span key={idx} className="text-mute">{k}</span>
                        ) : (
                          <kbd
                            key={idx}
                            className="rounded-md border border-line-strong bg-card px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink"
                          >
                            {k}
                          </kbd>
                        ),
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
