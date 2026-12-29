"use client";

import { useEffect, useState, type ReactNode } from "react";
import TriageFocusCard from "@/components/triage-focus-card";
import { CARD, NEUTRAL, type CategoryView } from "@/components/triage-ui";
import type { DraftTone, ReplyTemplate, TriageActions } from "@/components/use-triage-actions";
import type { CustomCategory } from "@/lib/email-rules";
import { decodeEntities } from "@/lib/email-view";
import { senderInfo, type TriItem } from "@/lib/triage";
import { speakPtBr, stopSpeaking } from "@/lib/voice";

type Props = {
  focus: TriItem | null;
  idx: number;
  queue: TriItem[];
  snoozed: Record<string, string>;
  snoozedItems: TriItem[];
  customList: CustomCategory[];
  view: CategoryView;
  templates: ReplyTemplate[];
  actions: TriageActions;
  onGo: (delta: number) => void;
  empty: ReactNode; // shown when there is no e-mail in focus
  financeTz: string | null;
};

// Frame around the e-mail in focus. Reading aloud and the draft tone live here so they outlast each card.
export default function TriageFocusSection({ focus, idx, queue, snoozed, snoozedItems, customList, view, templates, actions, onGo, empty, financeTz }: Props) {
  const [tone, setTone] = useState<DraftTone>("direto");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  useEffect(() => () => stopSpeaking(), []);

  const toggleSpeech = (item: TriItem) => {
    if (speakingId === item.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    const who = senderInfo(item.sender).nome;
    const snippet = decodeEntities(item.snippet);
    const script = `E-mail de ${who}. Assunto: ${item.subject}. ${snippet || ""}`;
    speakPtBr(script, {
      onStart: () => setSpeakingId(item.id),
      onEnd: () => setSpeakingId((cur) => (cur === item.id ? null : cur)),
    });
  };

  const step = (delta: number) => {
    stopSpeaking();
    setSpeakingId(null);
    actions.setActionError(null);
    onGo(delta);
  };

  return (
    <section aria-label="E-mail em foco" className="relative min-w-0 lg:col-span-2">
      {queue.length > 1 && (
        <>
          <div aria-hidden="true" className="absolute inset-x-2 -bottom-2 top-2 rounded-[28px]" style={{ background: "var(--surface-3)" }} />
          <div aria-hidden="true" className="absolute inset-x-4 -bottom-4 top-4 rounded-[28px] border border-line" style={{ background: "var(--line)" }} />
        </>
      )}
      <div className={`${CARD} relative flex flex-col gap-5 transition duration-150 ${actions.leaving ? "-translate-x-2 opacity-0" : ""}`} style={NEUTRAL}>
        {focus ? (
          <TriageFocusCard
            financeTz={financeTz}
            focus={focus}
            position={idx}
            queueLength={queue.length}
            customList={customList}
            view={view}
            templates={templates}
            actions={actions}
            speaking={speakingId === focus.id}
            onToggleSpeech={() => toggleSpeech(focus)}
            onStep={step}
            tone={tone}
            onToneChange={setTone}
          />
        ) : (
          empty
        )}
        {snoozedItems.length > 0 && (
          <details className="mt-4 border-t border-line pt-3">
            <summary className="cursor-pointer text-xs font-semibold text-mute hover:text-ink">
              💤 Adiados ({snoozedItems.length})
            </summary>
            <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
              {snoozedItems.map((it) => (
                <li key={it.id} className="flex items-center justify-between gap-2 rounded-xl bg-bg px-3 py-2 text-xs">
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">
                    {it.subject} <span className="text-mute">· até {snoozed[it.id]?.split("-").reverse().slice(0, 2).join("/")}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => actions.unsnoozeItem(it.id)}
                    className="btn spring-btn min-h-7 shrink-0 px-2.5 py-0.5 text-[11px]"
                  >
                    Acordar
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}
