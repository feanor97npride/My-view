"use client";

import { useEffect, useState } from "react";

const ZEN_KEY = "myview:zen-mode";

export default function HomeQuickBar() {
  const [zen, setZen] = useState(false);

  useEffect(() => {
    const apply = (on: boolean) => {
      setZen(on);
      if (on) document.documentElement.setAttribute("data-zen", "1");
      else document.documentElement.removeAttribute("data-zen");
    };

    try {
      if (localStorage.getItem(ZEN_KEY) === "1") apply(true);
    } catch {
      // ignore storage errors
    }

    const onToggle = () => {
      setZen((prev) => {
        const next = !prev;
        try {
          localStorage.setItem(ZEN_KEY, next ? "1" : "0");
        } catch {
          // ignore storage errors
        }
        if (next) document.documentElement.setAttribute("data-zen", "1");
        else document.documentElement.removeAttribute("data-zen");
        return next;
      });
    };

    window.addEventListener("myview:toggle-zen", onToggle);
    return () => {
      window.removeEventListener("myview:toggle-zen", onToggle);
      document.documentElement.removeAttribute("data-zen");
    };
  }, []);

  const toggleZen = () => {
    window.dispatchEvent(new CustomEvent("myview:toggle-zen"));
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("myview:open-new-event"))}
        title="Registrar novo evento na Google Agenda"
        className="btn btn-primary spring-btn min-h-9 px-3 py-1 text-xs"
      >
        + Evento
      </button>

      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("myview:open-new-task"))}
        title="Criar nova tarefa rápida no ClickUp (atalho N)"
        className="btn spring-btn min-h-9 px-3 py-1 text-xs"
      >
        + Tarefa <kbd className="ml-1 hidden rounded border border-line-strong bg-bg px-1 text-[10px] font-mono sm:inline">N</kbd>
      </button>

      <button
        type="button"
        onClick={toggleZen}
        aria-pressed={zen}
        title="Ocultar cards secundários e focar apenas na agenda e tarefas de hoje"
        className={`btn spring-btn min-h-9 px-3 py-1 text-xs ${
          zen ? "border-primary bg-primary-soft text-primary-ink" : ""
        }`}
      >
        {zen ? "🧘 Foco ativo" : "🧘 Modo Foco"}
      </button>

      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("myview:open-shortcuts"))}
        title="Ver guia de atalhos de teclado (?)"
        aria-label="Atalhos de teclado"
        className="btn spring-btn hidden min-h-9 px-2.5 py-1 font-mono text-xs sm:inline-flex"
      >
        ?
      </button>
    </div>
  );
}
