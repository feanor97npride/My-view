"use client";

import TriageBill from "@/components/triage-bill";
import TriageAttachments from "@/components/triage-attachments";
import TriageScheduleForm from "@/components/triage-schedule-form";
import { Avatar, ExtLink, label, type CategoryView } from "@/components/triage-ui";
import type { DraftTone, ReplyTemplate, TriageActions } from "@/components/use-triage-actions";
import { CATEGORIES, type CustomCategory } from "@/lib/email-rules";
import { decodeEntities } from "@/lib/email-view";
import { openInObsidian } from "@/lib/obsidian";
import { extractFinance, filaOf, senderInfo, type TriItem } from "@/lib/triage";

type Props = {
  focus: TriItem;
  position: number; // index of the e-mail in the queue
  queueLength: number;
  customList: CustomCategory[];
  view: CategoryView;
  templates: ReplyTemplate[];
  actions: TriageActions;
  speaking: boolean;
  onToggleSpeech: () => void;
  onStep: (delta: number) => void;
  tone: DraftTone;
  onToneChange: (tone: DraftTone) => void;
  financeTz: string | null; // null = this account has no Financeiro
};

// The e-mail being triaged and everything that can be done with it.
export default function TriageFocusCard({
  focus,
  position,
  queueLength,
  customList,
  view,
  templates,
  actions,
  speaking,
  onToggleSpeech,
  onStep,
  tone,
  onToneChange,
  financeTz,
}: Props) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-[0.08em] text-mute">Em foco</span>
          <span className="rounded-full px-3 py-1 text-xs font-bold" style={view.tileFill(view.isCustom(focus.category) ? focus.category : view.queueOf(focus.category))}>
            {view.isCustom(focus.category) ? view.labelOf(focus.category) : label(view.queueOf(focus.category))}
          </span>
          {!view.isCustom(focus.category) && view.queueOf(focus.category) !== focus.category && (
            <span className={`chip ${view.chipOf(focus.category)}`}>{view.labelOf(focus.category)}</span>
          )}
          <select
            aria-label="Mudar categoria"
            value={focus.category}
            onChange={(e) => actions.recategorizeFocus(focus, e.target.value)}
            className="min-h-8 rounded-full border border-line-strong bg-card px-2.5 text-xs font-medium text-mute hover:text-ink"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{label(c)}</option>
            ))}
            {customList.length > 0 && (
              <optgroup label="Categorias de destaque">
                {customList.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </optgroup>
            )}
          </select>
        </span>
        <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
          <button
            type="button"
            onClick={onToggleSpeech}
            aria-label={speaking ? "Parar leitura do e-mail" : `Ouvir e-mail: ${focus.subject}`}
            className="btn spring-btn min-h-8 bg-card px-2.5 py-1 text-xs"
          >
            {speaking ? "⏹ Parar" : "🔊 Ouvir"}
          </button>
          <span>
            {focus.when}
            {focus.unread ? " · não lido" : ""}
            {queueLength > 1 && ` · ${position + 1} de ${queueLength}`}
          </span>
          {queueLength > 1 && (
            <span className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onStep(-1)}
                title="E-mail anterior (K)"
                aria-label="E-mail anterior"
                className="btn spring-btn flex h-8 w-8 items-center justify-center p-0 text-base leading-none"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => onStep(1)}
                title="Próximo e-mail (J)"
                aria-label="Próximo e-mail"
                className="btn spring-btn flex h-8 w-8 items-center justify-center p-0 text-base leading-none"
              >
                ›
              </button>
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Avatar name={senderInfo(focus.sender).nome} cat={filaOf(focus.category)} size={48} />
        <div className="min-w-0">
          <div className="truncate font-semibold">{senderInfo(focus.sender).nome}</div>
          <div className="truncate text-sm text-mute">{senderInfo(focus.sender).dominio || senderInfo(focus.sender).email}</div>
        </div>
      </div>
      <h2 className="break-words font-display text-xl font-bold leading-tight sm:text-2xl md:text-[30px]">{focus.subject}</h2>
      <div className="rounded-2xl p-4 text-[15px] text-ink" style={{ background: "var(--surface-3)" }}>
        {focus.category === "financeiro" && (() => {
          const fin = extractFinance(`${focus.subject} ${decodeEntities(focus.snippet)}`);
          return (fin.valor || fin.vencimento) ? (
            <p className="mb-2 flex flex-wrap gap-3 text-sm font-bold">
              {fin.valor && <span>{fin.valor}</span>}
              {fin.vencimento && <span className="text-mute">Vence: {fin.vencimento}</span>}
            </p>
          ) : null;
        })()}
        <p className="m-0">{decodeEntities(focus.snippet) || "Sem prévia disponível."}</p>
        <TriageAttachments item={focus} />
        {financeTz && filaOf(focus.category) === "financeiro" && <TriageBill key={focus.id} item={focus} timeZone={financeTz} />}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <button
          type="button"
          onClick={() => actions.archiveFocus(focus)}
          className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] border border-line-strong bg-transparent text-center font-semibold text-ink hover:bg-primary-soft"
        >
          <span>Arquivar</span>
          <span className="text-[11px] font-medium opacity-70">A</span>
        </button>
        <button
          type="button"
          onClick={() => actions.openSchedule(focus)}
          style={{ background: "var(--k-agendamento)", color: "var(--kt-agendamento)" }}
          className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] border-0 text-center font-semibold hover:brightness-110"
        >
          <span>{focus.calendarEventId ? "Já agendado" : "Pôr na agenda"}</span>
          <span className="text-[11px] font-medium opacity-70">G</span>
        </button>
        <button
          type="button"
          disabled={!!focus.clickupTaskId}
          onClick={() => actions.taskFocus(focus)}
          style={{ background: "var(--k-trabalho)", color: "var(--kt-trabalho)" }}
          className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] border-0 text-center font-semibold hover:brightness-110 disabled:opacity-60"
        >
          <span>{focus.clickupTaskId ? "Já virou tarefa" : "Virar tarefa"}</span>
          <span className="text-[11px] font-medium opacity-70">T</span>
        </button>
        <ExtLink
          href={focus.url}
          style={{ background: "var(--k-acao)", color: "var(--kt-acao)" }}
          className="flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-[18px] text-center font-semibold no-underline hover:brightness-110"
        >
          <span>Responder</span>
          <span className="text-[11px] font-medium opacity-70">R</span>
        </ExtLink>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Tom do rascunho"
            value={tone}
            onChange={(e) => onToneChange(e.target.value as DraftTone)}
            className="min-h-8 rounded-lg border border-line-strong bg-card px-2 text-xs text-ink"
          >
            <option value="direto">Tom: Direto</option>
            <option value="formal">Tom: Formal</option>
            <option value="followup">Tom: Follow-up</option>
          </select>
          <button
            type="button"
            disabled={actions.aiDrafting}
            onClick={() => actions.aiDraftFocus(focus, tone)}
            className="btn btn-primary spring-btn min-h-8 px-3 py-1 text-xs disabled:opacity-60"
          >
            {actions.aiDrafting ? "Gerando rascunho…" : "✨ Rascunho IA"}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => actions.toggleReadFocus(focus)}
            className="btn spring-btn min-h-8 px-2.5 py-1 text-xs"
          >
            {focus.unread ? "✓ Marcar lido" : "Marcar não lido"}
          </button>
          <span className="text-[11px] text-mute">Soneca:</span>
          <button
            type="button"
            onClick={() => actions.snoozeFocus(focus, "tomorrow")}
            className="btn spring-btn min-h-8 px-2.5 py-1 text-xs"
          >
            💤 Amanhã
          </button>
          <button
            type="button"
            onClick={() => actions.snoozeFocus(focus, "monday")}
            className="btn spring-btn min-h-8 px-2.5 py-1 text-xs"
          >
            Segunda
          </button>
          <button
            type="button"
            onClick={() =>
              openInObsidian({
                title: focus.subject.replace(/[\\/:*?"<>|]/g, "-").slice(0, 80),
                content: `# ${focus.subject}\n\n- **De:** ${focus.sender}\n- **Data:** ${focus.when}\n- **Categoria:** ${view.labelOf(focus.category)}\n- **Gmail:** [Abrir conversa](${focus.url})\n\n## Resumo\n${decodeEntities(focus.snippet)}`,
              })
            }
            title="Salvar resumo do e-mail no Obsidian"
            className="btn spring-btn min-h-8 px-2.5 py-1 text-xs"
          >
            📓 Obsidian
          </button>
          <button
            type="button"
            onClick={() => void actions.addToNewsletter(focus)}
            title="Adicionar assunto às Newsletters em áudio"
            className="btn spring-btn min-h-8 px-2.5 py-1 text-xs"
          >
            📰 Newsletter
          </button>
        </div>
      </div>
      {templates.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-mute">Templates:</span>
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              disabled={actions.aiDrafting}
              onClick={() => actions.templateDraftFocus(focus, tpl)}
              className="btn spring-btn min-h-7 px-2.5 py-0.5 text-[11px] disabled:opacity-60"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      )}
      {actions.aiDraftPreview?.emailId === focus.id && (
        <div className="rounded-2xl border border-primary/30 bg-primary-soft/50 p-3.5 text-sm">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-primary-ink">Rascunho salvo no Gmail</span>
            <ExtLink href={focus.url} className="text-xs font-semibold">Abrir rascunho ↗</ExtLink>
          </div>
          <p className="m-0 whitespace-pre-wrap text-xs text-ink">{actions.aiDraftPreview.text}</p>
        </div>
      )}
      {focus.clickupTaskId && focus.clickupTaskId !== "pending" && (
        <p className="m-0 text-sm">
          <ExtLink href={`https://app.clickup.com/t/${focus.clickupTaskId}`} className="font-semibold">Tarefa criada no ClickUp ↗</ExtLink>
        </p>
      )}
      {actions.sched?.id === focus.id && (
        <TriageScheduleForm actions={actions} />
      )}
      <p className="m-0 text-xs text-mute">Arquivar, Pôr na agenda e Virar tarefa já atuam direto (com Desfazer). Responder abre a conversa no Gmail.</p>
    </>
  );
}
