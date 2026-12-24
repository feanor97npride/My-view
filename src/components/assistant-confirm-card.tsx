import type { PendingView } from "@/lib/assistant-confirm";

export default function AssistantConfirmCard({
  pending,
  busy,
  onDecide,
}: {
  pending: PendingView;
  busy: boolean;
  onDecide: (approve: boolean) => void;
}) {
  return (
    <section
      aria-label="Ações aguardando sua confirmação"
      className="flex w-full flex-col gap-2.5 rounded-2xl border border-primary/40 bg-primary-soft/50 px-3.5 py-3 text-left"
    >
      <p className="m-0 text-xs font-semibold text-primary-ink">Aguardando sua confirmação</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {pending.actions.map((a, i) => (
          <li key={i} className="flex flex-col gap-1 text-sm text-ink">
            <span className="font-medium break-words">{a.label}</span>
            {a.details && (
              <p className="m-0 max-h-36 overflow-y-auto rounded-xl bg-card px-2.5 py-2 text-xs break-words whitespace-pre-wrap text-mute">
                {a.details}
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={() => onDecide(false)} className="btn spring-btn min-h-10 px-4 text-xs disabled:opacity-60">
          Cancelar
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onDecide(true)}
          className="btn btn-primary spring-btn min-h-10 px-5 text-xs disabled:opacity-60"
        >
          {busy ? "Aguarde…" : "Confirmar"}
        </button>
      </div>
    </section>
  );
}
