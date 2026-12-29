"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import HighlightCategoriesModal from "@/components/highlight-categories-modal";
import TriageFocusEmpty from "@/components/triage-focus-empty";
import TriageFocusSection from "@/components/triage-focus-section";
import TriageHeader from "@/components/triage-header";
import TriageLightReading from "@/components/triage-light-reading";
import TriageNextUp from "@/components/triage-next-up";
import TriageQueueStrip from "@/components/triage-queue-strip";
import TriageShortcutsHelp from "@/components/triage-shortcuts-help";
import TriageSideTiles from "@/components/triage-side-tiles";
import { categoryView, type Waiting } from "@/components/triage-ui";
import TriageWaiting from "@/components/triage-waiting";
import { ActionToast } from "@/components/ui";
import { useTriageActions, type ReplyTemplate } from "@/components/use-triage-actions";
import type { CustomCategory } from "@/lib/email-rules";
import { filterEmails } from "@/lib/email-view";
import { FILAS, buildQueue, filaOf, resumir, senderInfo, type TriItem } from "@/lib/triage";

export default function TriageBoard({
  items: initialItems,
  waiting,
  waitingError,
  dateLine,
  awaitingDays,
  initialFila,
  shortcutsEnabled = true,
  initialSnoozed = {},
  todayKey = "",
  templates = [],
  customCategories = [],
  initialNextPageToken = null,
  financeTz = null,
}: {
  items: TriItem[];
  waiting: Waiting[] | null; // null = could not be read
  waitingError: string | null;
  dateLine: string;
  awaitingDays: number;
  initialFila: string | null;
  shortcutsEnabled?: boolean;
  initialSnoozed?: Record<string, string>;
  todayKey?: string;
  templates?: ReplyTemplate[];
  customCategories?: CustomCategory[];
  initialNextPageToken?: string | null;
  financeTz?: string | null;
}) {
  const [customList, setCustomList] = useState<CustomCategory[]>(customCategories);
  useEffect(() => setCustomList(customCategories), [customCategories]);

  const view = useMemo(() => categoryView(customList), [customList]);

  const [items, setItems] = useState<TriItem[]>(initialItems);
  useEffect(() => setItems(initialItems), [initialItems]);

  const [nextPageToken, setNextPageToken] = useState<string | null>(initialNextPageToken);
  useEffect(() => setNextPageToken(initialNextPageToken), [initialNextPageToken]);
  const [loadingMore, setLoadingMore] = useState(false);
  const autoTriedRef = useRef<Set<string>>(new Set());

  const [snoozed, setSnoozed] = useState<Record<string, string>>(initialSnoozed);
  useEffect(() => setSnoozed(initialSnoozed), [initialSnoozed]);

  const [filtro, setFiltro] = useState<string | null>(initialFila);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [q, setQ] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [announce, setAnnounce] = useState(""); // read by screen readers
  const search = useRef<HTMLInputElement>(null);

  const activeItems = useMemo(
    () => items.filter((i) => !(snoozed[i.id] && (todayKey ? snoozed[i.id] > todayKey : true))),
    [items, snoozed, todayKey],
  );
  const snoozedItems = useMemo(
    () => items.filter((i) => !!(snoozed[i.id] && (todayKey ? snoozed[i.id] > todayKey : true))),
    [items, snoozed, todayKey],
  );
  const visible = useMemo(() => (q.trim() ? filterEmails(activeItems, { q }) : activeItems), [activeItems, q]);
  const resumo = useMemo(() => resumir(activeItems), [activeItems]); // the header always describes the whole window
  const queue = useMemo(() => buildQueue(visible, filtro), [visible, filtro]);
  const focus = queue.find((i) => i.id === focusId) ?? queue[0] ?? null;
  const idx = focus ? queue.indexOf(focus) : -1;
  const aSeguir = queue.filter((i) => i !== focus).slice(0, 3);
  const informativos = visible.filter((i) => filaOf(i.category) === "informativo" && i.inInbox !== false);
  const unreadInformativos = informativos.filter((i) => i.unread);

  const allQueueIds = useMemo(() => [...FILAS, ...customList.map((c) => c.id)], [customList]);
  const count = (f: string) => (f === "aguardando" ? (waiting ? waiting.length : null) : (resumo.porCategoria[f] ?? 0));
  const unreadPessoal = visible.filter((i) => filaOf(i.category) === "pessoal" && i.unread && i.inInbox !== false && !i.triado);

  const actions = useTriageActions({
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
  });
  const { actionError, setActionError, toast, setToast, showToast, sched, setSched, archiveFocus, taskFocus, openSchedule } = actions;

  const loadMoreEmails = async () => {
    if (!nextPageToken || loadingMore) return;
    const tokenUsed = nextPageToken;
    autoTriedRef.current.add(tokenUsed);
    setLoadingMore(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/emails/page?pageToken=${encodeURIComponent(tokenUsed)}`);
      const j = (await res.json().catch(() => ({}))) as { items?: TriItem[]; nextPageToken?: string | null; error?: string };
      if (!res.ok) {
        setActionError(j.error ?? `Erro ${res.status}`);
        return;
      }
      const incoming = j.items ?? [];
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const fresh = incoming.filter((x) => !seen.has(x.id));
        return fresh.length ? [...prev, ...fresh] : prev;
      });
      setNextPageToken(j.nextPageToken ?? null);
    } catch {
      setActionError("Falha de conexão ao carregar e-mails anteriores.");
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (queue.length === 0 && !q.trim() && filtro !== "aguardando" && nextPageToken && !loadingMore && !autoTriedRef.current.has(nextPageToken)) {
      void loadMoreEmails();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue.length, q, filtro, nextPageToken, loadingMore]);

  const go = (delta: number) => {
    if (queue.length === 0) return;
    setSched(null);
    setFocusId(queue[(Math.max(idx, 0) + delta + queue.length) % queue.length].id);
  };

  // Listens on the screen container, not on window, and ignores typing in fields.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Escape" && sched) {
      setSched(null);
      return;
    }
    if (t.matches("input, textarea, select, [contenteditable]")) {
      if (e.key === "Escape") (t as HTMLElement).blur();
      return;
    }
    if (!shortcutsEnabled) return;
    const k = e.key.toLowerCase();
    if (k === "j" || k === "arrowright") go(1);
    else if (k === "k" || k === "arrowleft") go(-1);
    else if (k === "a" && focus) archiveFocus(focus);
    else if (k === "g" && focus) {
      e.preventDefault();
      openSchedule(focus);
    } else if (k === "t" && focus) taskFocus(focus);
    else if (k === "u" && toast) {
      const undo = toast.undo;
      setToast(null);
      undo();
    } else if (k === "/") {
      e.preventDefault();
      search.current?.focus();
    } else if (k === "?") setHelp((h) => !h);
    else if (k === "r" && focus) window.open(focus.url, "_blank", "noopener,noreferrer");
    else if (/^[1-9]$/.test(k)) {
      const target = allQueueIds[Number(k) - 1];
      if (target) setFiltro((f) => (f === target ? null : target));
    }
    else return;
    if (k !== "r") e.stopPropagation();
  };

  // Announces which e-mail is in focus for screen readers.
  useEffect(() => {
    setAnnounce(focus ? `Agora: ${senderInfo(focus.sender).nome}, ${focus.subject}` : "");
  }, [focus]);

  return (
    <div onKeyDown={onKeyDown} className="mx-auto flex w-full max-w-[1600px] flex-col gap-[26px] p-4 md:px-8 md:pb-14 md:pt-8 xl:px-10">
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>

      {/* 1 · Cabeçalho */}
      <TriageHeader
        dateLine={dateLine}
        resumo={resumo}
        searchRef={search}
        q={q}
        onSearch={setQ}
        canLoadMore={!!nextPageToken}
        loadingMore={loadingMore}
        onLoadMore={() => void loadMoreEmails()}
      />

      {actionError && (
        <div role="alert" className="chip-red flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="btn min-h-9 px-3 py-1 text-xs">Fechar</button>
        </div>
      )}

      {/* 2 · Faixa de filas + categorias de destaque personalizadas */}
      <TriageQueueStrip
        customList={customList}
        view={view}
        count={count}
        focus={focus}
        filtro={filtro}
        onFilter={setFiltro}
        onManage={() => setCatModalOpen(true)}
      />

      {/* 3 · Cartão em foco + Financeiro / Trabalho */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <TriageFocusSection
          financeTz={financeTz}
          focus={focus}
          idx={idx}
          queue={queue}
          snoozed={snoozed}
          snoozedItems={snoozedItems}
          customList={customList}
          view={view}
          templates={templates}
          actions={actions}
          onGo={go}
          empty={
            <TriageFocusEmpty
              q={q}
              filtro={filtro}
              filtroLabel={filtro ? view.labelOf(filtro) : ""}
              readCount={items.filter((i) => !i.unread).length}
              canLoadMore={!!nextPageToken}
              loadingMore={loadingMore}
              onLoadMore={() => void loadMoreEmails()}
              onClearSearch={() => setQ("")}
              onClearFilter={() => setFiltro(null)}
            />
          }
        />
        <TriageSideTiles visible={visible} resumo={resumo} onFilter={setFiltro} />
      </div>

      {/* 4 · A seguir + Aguardando / Pessoal */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <TriageNextUp
          items={aSeguir}
          filtro={filtro}
          view={view}
          canAdvance={queue.length > 1}
          onNext={() => go(1)}
          onFocus={setFocusId}
          onTask={taskFocus}
        />
        <TriageWaiting
          waiting={waiting}
          waitingError={waitingError}
          awaitingDays={awaitingDays}
          drafted={actions.drafted}
          onFollowup={actions.followupWaiting}
          pessoal={unreadPessoal}
        />
      </div>

      {/* 5 · Leitura leve */}
      <TriageLightReading
        visible={visible}
        informativos={informativos}
        unreadCount={unreadInformativos.length}
        actions={actions}
        onShowAll={() => setFiltro("informativo")}
      />

      {/* Atalhos */}
      <TriageShortcutsHelp enabled={shortcutsEnabled} open={help} onToggle={() => setHelp((h) => !h)} />

      {catModalOpen && (
        <HighlightCategoriesModal
          categories={customList}
          countOf={(id) => count(id) ?? 0}
          onClose={() => setCatModalOpen(false)}
          onChange={setCustomList}
          onAdded={(name) => showToast(`Categoria "${name}" adicionada ao destaque`, () => {})}
          onRemoved={(id, name) => {
            if (filtro === id) setFiltro(null);
            showToast(`Categoria "${name}" removida`, () => {});
          }}
        />
      )}

      <ActionToast
        toast={toast ? { ...toast, undoLabel: "Desfazer (U)" } : null}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
