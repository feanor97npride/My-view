"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { plural, type CategoryView, type Waiting } from "@/components/triage-ui";
import { decodeEntities } from "@/lib/email-view";
import { filaOf, senderInfo, type TriItem } from "@/lib/triage";

export type DraftTone = "direto" | "formal" | "followup";
export type ReplyTemplate = { id: string; label: string; body: string };
export type ScheduleDraft = { id: string; title: string; start: string; minutes: number };

type Input = {
  items: TriItem[];
  setItems: Dispatch<SetStateAction<TriItem[]>>;
  snoozed: Record<string, string>;
  setSnoozed: Dispatch<SetStateAction<Record<string, string>>>;
  queue: TriItem[];
  focus: TriItem | null;
  setFocusId: (id: string | null) => void;
  informativos: TriItem[];
  unreadInformativos: TriItem[];
  view: CategoryView;
};

// Everything the user can do to an e-mail. Each action changes the screen first, then calls the server,
// and puts things back when the server refuses. Most of them offer an undo.
export function useTriageActions({
  items,
  setItems,
  snoozed,
  setSnoozed,
  queue,
  focus,
  setFocusId,
  informativos,
  unreadInformativos,
  view,
}: Input) {
  const [leaving, setLeaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ label: string; undo: () => void } | null>(null);
  const [sched, setSched] = useState<ScheduleDraft | null>(null);
  const [drafted, setDrafted] = useState<Record<string, boolean>>({});
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiDraftPreview, setAiDraftPreview] = useState<{ emailId: string; text: string } | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string, undo: () => void) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ label: msg, undo });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  };
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const postAction = async <T extends Record<string, unknown> = Record<string, unknown>>(
    body: unknown,
  ): Promise<{ ok: true; data: T } | { ok: false; error: string }> => {
    try {
      const res = await fetch("/api/emails/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (res.ok) return { ok: true, data: j };
      return { ok: false, error: j.error ?? `Erro ${res.status}` };
    } catch {
      return { ok: false, error: "Falha de conexão ao executar a ação." };
    }
  };

  const advanceWithMotion = (commit: () => void) => {
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) commit();
    else {
      setLeaving(true);
      setTimeout(commit, 150);
    }
  };

  const archiveFocus = (item: TriItem) => {
    setActionError(null);
    setSched(null);
    const nextItem = queue.find((i) => i.id !== item.id) ?? null;
    advanceWithMotion(() => {
      setLeaving(false);
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, inInbox: false } : x)));
      setFocusId(nextItem?.id ?? null);
      const undo = () => {
        setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, inInbox: true } : x)));
        setFocusId(item.id);
        void postAction({ action: "unarchive", id: item.id }).then((r) => {
          if (!r.ok) setActionError(r.error);
        });
      };
      showToast("Arquivado", undo);
      void postAction({ action: "archive", id: item.id }).then((r) => {
        if (!r.ok) {
          setToast(null);
          setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, inInbox: true } : x)));
          setFocusId(item.id);
          setActionError(r.error);
        }
      });
    });
  };

  const taskFocus = (item: TriItem) => {
    if (item.clickupTaskId) return;
    setActionError(null);
    setSched(null);
    const isFocused = item.id === focus?.id;
    const nextItem = isFocused ? (queue.find((i) => i.id !== item.id) ?? null) : null;
    const run = () => {
      setLeaving(false);
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, triado: true, clickupTaskId: "pending" } : x)));
      if (isFocused) setFocusId(nextItem?.id ?? null);
      const description = `${decodeEntities(item.snippet)}\n\nDe: ${item.sender}\nConversa: ${item.url}`.trim();
      void postAction<{ taskId?: string }>({ action: "task", title: item.subject, description, emailId: item.id, threadId: item.threadId }).then((r) => {
        if (!r.ok) {
          setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, triado: false, clickupTaskId: undefined } : x)));
          if (isFocused) setFocusId(item.id);
          setActionError(r.error);
          return;
        }
        const taskId = r.data.taskId;
        setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, clickupTaskId: taskId } : x)));
        showToast("Tarefa criada no ClickUp", () => {
          setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, triado: false, clickupTaskId: undefined } : x)));
          if (isFocused) setFocusId(item.id);
          if (taskId) {
            void postAction({ action: "untask", taskId }).then((u) => {
              if (!u.ok) setActionError(u.error);
            });
          }
        });
      });
    };
    if (isFocused) advanceWithMotion(run);
    else run();
  };

  const openSchedule = (item: TriItem) => {
    setActionError(null);
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 1);
    const pad = (n: number) => String(n).padStart(2, "0");
    const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
    setSched({ id: item.id, title: item.subject, start: local, minutes: 30 });
  };

  const confirmSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sched) return;
    const item = items.find((x) => x.id === sched.id);
    if (!item) return;
    const startDate = new Date(sched.start);
    if (Number.isNaN(startDate.getTime())) {
      setActionError("Informe uma data e hora válidas.");
      return;
    }
    const endDate = new Date(startDate.getTime() + sched.minutes * 60_000);
    const payload = {
      action: "schedule",
      title: sched.title.trim() || item.subject,
      description: `${decodeEntities(item.snippet)}\n\nDe: ${item.sender}\nConversa: ${item.url}`.trim(),
      startIso: startDate.toISOString(),
      endIso: endDate.toISOString(),
    };
    setSched(null);
    setActionError(null);
    const nextItem = queue.find((i) => i.id !== item.id) ?? null;
    advanceWithMotion(() => {
      setLeaving(false);
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, triado: true, calendarEventId: "pending" } : x)));
      setFocusId(nextItem?.id ?? null);
      void postAction<{ eventId?: string }>(payload).then((r) => {
        if (!r.ok) {
          setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, triado: false, calendarEventId: undefined } : x)));
          setFocusId(item.id);
          setActionError(r.error);
          return;
        }
        const eventId = r.data.eventId;
        setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, calendarEventId: eventId } : x)));
        showToast("Adicionado à agenda", () => {
          setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, triado: false, calendarEventId: undefined } : x)));
          setFocusId(item.id);
          if (eventId) {
            void postAction({ action: "unschedule", eventId }).then((u) => {
              if (!u.ok) setActionError(u.error);
            });
          }
        });
      });
    });
  };

  const toggleReadFocus = (item: TriItem) => {
    setActionError(null);
    const nextUnread = !item.unread;
    const nextItem = !nextUnread ? (queue.find((i) => i.id !== item.id) ?? null) : null;
    const apply = (unreadVal: boolean, triadoVal: boolean | undefined, focusTarget: string | null) => {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, unread: unreadVal, triado: triadoVal } : x)));
      if (focusTarget !== undefined) setFocusId(focusTarget);
    };
    const commit = () => {
      setLeaving(false);
      apply(nextUnread, !nextUnread ? true : false, !nextUnread ? (nextItem?.id ?? null) : item.id);
      const undo = () => {
        apply(item.unread, item.triado, item.id);
        void postAction({ action: item.unread ? "markUnread" : "markRead", ids: [item.id] }).then((u) => {
          if (!u.ok) setActionError(u.error);
        });
      };
      showToast(nextUnread ? "Marcado como não lido" : "Marcado como lido", undo);
      void postAction({ action: nextUnread ? "markUnread" : "markRead", ids: [item.id] }).then((r) => {
        if (!r.ok) {
          setToast(null);
          apply(item.unread, item.triado, item.id);
          setActionError(r.error);
        }
      });
    };
    if (!nextUnread) advanceWithMotion(commit);
    else commit();
  };

  const markInformativosRead = () => {
    const ids = unreadInformativos.map((i) => i.id);
    if (ids.length === 0) return;
    setActionError(null);
    const idSet = new Set(ids);
    setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, unread: false } : x)));
    const undo = () => {
      setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, unread: true } : x)));
      void postAction({ action: "markUnread", ids }).then((r) => {
        if (!r.ok) setActionError(r.error);
      });
    };
    showToast(`${plural(ids.length, "informativo marcado", "informativos marcados")} como lidos`, undo);
    void postAction({ action: "markRead", ids }).then((r) => {
      if (!r.ok) {
        setToast(null);
        setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, unread: true } : x)));
        setActionError(r.error);
      }
    });
  };

  const followupWaiting = (w: Waiting) => {
    if (drafted[w.threadId]) return;
    setActionError(null);
    setDrafted((prev) => ({ ...prev, [w.threadId]: true }));
    void postAction<{ draftId?: string }>({
      action: "followup",
      threadId: w.threadId,
      to: w.toAddress,
      subject: w.subject,
    }).then((r) => {
      if (!r.ok) {
        setDrafted((prev) => ({ ...prev, [w.threadId]: false }));
        setActionError(r.error);
        return;
      }
      const draftId = r.data.draftId;
      showToast(`Rascunho de cobrança criado para ${w.to}`, () => {
        setDrafted((prev) => ({ ...prev, [w.threadId]: false }));
        if (draftId) {
          void postAction({ action: "unfollowup", draftId }).then((u) => {
            if (!u.ok) setActionError(u.error);
          });
        }
      });
    });
  };

  const aiDraftFocus = (item: TriItem, tone: DraftTone) => {
    if (aiDrafting) return;
    setActionError(null);
    setAiDrafting(true);
    const to = senderInfo(item.sender).email || item.sender;
    void postAction<{ draftId?: string; text?: string }>({
      action: "aiDraft",
      threadId: item.threadId,
      to,
      subject: item.subject,
      snippet: decodeEntities(item.snippet),
      tone,
    }).then((r) => {
      setAiDrafting(false);
      if (!r.ok) {
        setActionError(r.error);
        return;
      }
      if (r.data.text) setAiDraftPreview({ emailId: item.id, text: r.data.text });
      const draftId = r.data.draftId;
      showToast("Rascunho IA salvo no Gmail", () => {
        setAiDraftPreview((cur) => (cur?.emailId === item.id ? null : cur));
        if (draftId) {
          void postAction({ action: "unfollowup", draftId }).then((u) => {
            if (!u.ok) setActionError(u.error);
          });
        }
      });
    });
  };

  const templateDraftFocus = (item: TriItem, tpl: ReplyTemplate) => {
    if (aiDrafting) return;
    setActionError(null);
    setAiDrafting(true);
    const to = senderInfo(item.sender).email || item.sender;
    void postAction<{ draftId?: string }>({
      action: "templateDraft",
      threadId: item.threadId,
      to,
      subject: item.subject,
      body: tpl.body,
    }).then((r) => {
      setAiDrafting(false);
      if (!r.ok) {
        setActionError(r.error);
        return;
      }
      setAiDraftPreview({ emailId: item.id, text: tpl.body });
      const draftId = r.data.draftId;
      showToast(`Template "${tpl.label}" salvo no Gmail`, () => {
        setAiDraftPreview((cur) => (cur?.emailId === item.id ? null : cur));
        if (draftId) {
          void postAction({ action: "unfollowup", draftId }).then((u) => {
            if (!u.ok) setActionError(u.error);
          });
        }
      });
    });
  };

  const snoozeFocus = (item: TriItem, kind: "tomorrow" | "monday") => {
    setActionError(null);
    setSched(null);
    const nextItem = queue.find((i) => i.id !== item.id) ?? null;
    const prevUntil = snoozed[item.id];
    const optimisticUntil = "9999-12-31";
    advanceWithMotion(() => {
      setLeaving(false);
      setSnoozed((prev) => ({ ...prev, [item.id]: optimisticUntil }));
      setFocusId(nextItem?.id ?? null);
      const undo = () => {
        setSnoozed((prev) => {
          const n = { ...prev };
          if (prevUntil) n[item.id] = prevUntil;
          else delete n[item.id];
          return n;
        });
        setFocusId(item.id);
        void postAction({ action: "unsnooze", emailId: item.id }).catch(() => {});
      };
      showToast(kind === "monday" ? "Adiado até segunda-feira" : "Adiado para amanhã", undo);
      void postAction<{ until?: string }>({ action: "snooze", emailId: item.id, kind }).then((r) => {
        if (!r.ok) {
          setToast(null);
          undo();
          setActionError(r.error);
          return;
        }
        if (r.data.until) {
          setSnoozed((prev) => ({ ...prev, [item.id]: r.data.until! }));
        }
      });
    });
  };

  const unsnoozeItem = (id: string) => {
    setSnoozed((prev) => {
      const n = { ...prev };
      delete n[id];
      return n;
    });
    void postAction({ action: "unsnooze", emailId: id }).catch(() => {});
  };

  const summarizeInformativos = () => {
    if (informativos.length === 0 || summarizing) return;
    setActionError(null);
    setSummarizing(true);
    void postAction<{ summary?: string }>({
      action: "summarize",
      items: informativos.slice(0, 30).map((i) => ({
        sender: senderInfo(i.sender).nome,
        subject: i.subject,
        snippet: decodeEntities(i.snippet),
      })),
    }).then((r) => {
      setSummarizing(false);
      if (!r.ok) {
        setActionError(r.error);
        return;
      }
      setAiSummary(r.data.summary ?? null);
    });
  };

  const recategorizeFocus = (item: TriItem, category: string) => {
    if (!category || category === item.category) return;
    const senderEmail = senderInfo(item.sender).email;
    const prevCat = item.category;
    const affectedIds = new Set(
      items.filter((x) => (senderEmail ? senderInfo(x.sender).email === senderEmail : x.id === item.id)).map((x) => x.id),
    );
    const prevCats = new Map(items.filter((x) => affectedIds.has(x.id)).map((x) => [x.id, x.category]));
    setActionError(null);
    setItems((prev) => prev.map((x) => (affectedIds.has(x.id) ? { ...x, category } : x)));
    void postAction<{ prevRule?: string | null }>({
      action: "recategorize",
      emailId: item.id,
      senderEmail,
      category,
    }).then((r) => {
      if (!r.ok) {
        setItems((prev) => prev.map((x) => (prevCats.has(x.id) ? { ...x, category: prevCats.get(x.id)! } : x)));
        setActionError(r.error);
        return;
      }
      const hadRule = r.data.prevRule ?? null;
      showToast(`Categoria: ${view.labelOf(category)} (regra salva)`, () => {
        setItems((prev) => prev.map((x) => (prevCats.has(x.id) ? { ...x, category: prevCats.get(x.id)! } : x)));
        setFocusId(item.id);
        void postAction({
          action: "unrecategorize",
          emailId: item.id,
          senderEmail,
          previousCategory: prevCat,
          hadRule,
        }).then((u) => {
          if (!u.ok) setActionError(u.error);
        });
      });
    });
  };

  const muteSender = (email: string, nome: string) => {
    if (!email.includes("@")) return;
    const ids = items
      .filter((i) => filaOf(i.category) === "informativo" && i.inInbox !== false && senderInfo(i.sender).email === email)
      .map((i) => i.id);
    const idSet = new Set(ids);
    setActionError(null);
    setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, inInbox: false } : x)));
    void postAction<{ filterId?: string }>({ action: "mute", email, ids }).then((r) => {
      if (!r.ok) {
        setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, inInbox: true } : x)));
        setActionError(r.error);
        return;
      }
      const filterId = r.data.filterId;
      showToast(`${nome} silenciado no Gmail`, () => {
        setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, inInbox: true } : x)));
        if (filterId) {
          void postAction({ action: "unmute", filterId, ids }).then((u) => {
            if (!u.ok) setActionError(u.error);
          });
        }
      });
    });
  };

  const archiveInformativos = () => {
    const targets = informativos.map((i) => i.id);
    if (targets.length === 0) return;
    setActionError(null);
    const idSet = new Set(targets);
    setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, inInbox: false } : x)));
    showToast(`${targets.length} informativos arquivados`, () => {
      setItems((prev) => prev.map((x) => (idSet.has(x.id) ? { ...x, inInbox: true } : x)));
      void Promise.all(targets.map((id) => postAction({ action: "unarchive", id })));
    });
    void Promise.all(targets.map((id) => postAction({ action: "archive", id }))).then((results) => {
      const failed = results.find((r) => !r.ok);
      if (failed && !failed.ok) setActionError(failed.error);
    });
  };

  const addToNewsletter = async (item: TriItem) => {
    const term = item.subject.trim().slice(0, 80);
    if (!term) return;
    const res = await fetch("/api/emails/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "addRule", rule: term }),
    });
    if (res.ok) {
      setToast({
        label: "Adicionado às Newsletters em áudio",
        undo: () => {},
      });
    } else {
      setActionError("Não foi possível adicionar às Newsletters.");
    }
  };

  return {
    leaving,
    actionError,
    setActionError,
    toast,
    setToast,
    showToast,
    sched,
    setSched,
    openSchedule,
    confirmSchedule,
    drafted,
    aiDrafting,
    aiDraftPreview,
    aiSummary,
    setAiSummary,
    summarizing,
    archiveFocus,
    taskFocus,
    toggleReadFocus,
    snoozeFocus,
    unsnoozeItem,
    recategorizeFocus,
    aiDraftFocus,
    templateDraftFocus,
    addToNewsletter,
    followupWaiting,
    summarizeInformativos,
    markInformativosRead,
    archiveInformativos,
    muteSender,
  };
}
export type TriageActions = ReturnType<typeof useTriageActions>;
