import Link from "next/link";
import { auth } from "@/auth";
import DailyAutomations from "@/components/daily-automations";
import DailyBriefing from "@/components/daily-briefing";
import DayPlan from "@/components/day-plan";
import DayRing from "@/components/day-ring";
import HomeActionEmails from "@/components/home-action-emails";
import HomeBills from "@/components/home-bills";
import HomeQuickBar from "@/components/home-quick-bar";
import LiveMeeting from "@/components/live-meeting";
import NewsletterPlayer from "@/components/newsletter-player";
import ProactivePlan from "@/components/proactive-plan";
import PublicHome from "@/components/public-home";
import QuickNotes from "@/components/quick-notes";
import Reconnect from "@/components/reconnect";
import RefreshButton from "@/components/refresh-button";
import RetryNotice from "@/components/retry-notice";
import SpeakDayButton from "@/components/speak-day-button";
import TodayTasks from "@/components/today-tasks";
import { getCurrentUserAccess } from "@/lib/access";
import { can } from "@/lib/access-policy";
import { busyHours, timeline } from "@/lib/calendar";
import { cachedListStatuses, openTasks } from "@/lib/clickup";
import { billsText, staticAlerts, summarize } from "@/lib/day-summary";
import { listOpenBills } from "@/lib/finance";
import { formatCurrencyBRL } from "@/lib/finance-model";
import { gmailThreadUrl, shortDate } from "@/lib/email-view";
import { originsByTask } from "@/lib/links";
import { awaitingReply, searchNewsletterEmails, syncEmails } from "@/lib/gmail";
import { matchesNewsletter } from "@/lib/newsletter";
import {
  type AutomationState,
  DEFAULT_AUTOMATIONS,
  getAutoReadEmailRules,
  getAutomationPrefs,
  getAutomationState,
  getAwaitingDays,
  getCachedDailyBriefing,
  getCustomCategories,
  getMeetingWindow,
  getNewsletterRules,
  getPlanPrefs,
  getQuickNotes,
  getSelectedCalendars,
} from "@/lib/prefs";
import { DEFAULT_PLAN, DEFAULT_TZ, addDaysKey, dayKey, freeBlocks, planOverdue, scoreTask, suggestPlan, zonedMs, type Candidate } from "@/lib/task-dates";
import { extractFinance, filaOf, financeDueDays } from "@/lib/triage";

export const metadata = { title: "MY-VIEW" };

export default async function Home() {
  const session = await auth();
  const token = session?.accessToken;
  if (!token || session?.error === "RefreshAccessTokenError") {
    return <PublicHome />;
  }
  const access = await getCurrentUserAccess();
  if (!can(access, "home")) return null; // the layout shows the "acesso restrito" message
  const canEmails = can(access, "emails");
  const canNewsletters = access.allowedModules.includes("/newsletters");
  const email = session?.user?.email;

  // Rodada 1: preferências, tarefas e e-mails em paralelo (sem waterfall sequencial)
  const [selected, windowMin, planPrefs, awaitingDays, quickNotes, automationPrefs, automationState, autoReadRules, newsletterRules, customCategories, tasks, mail] = await Promise.all([
    getSelectedCalendars().catch(() => null),
    getMeetingWindow().catch(() => 30),
    getPlanPrefs().catch(() => DEFAULT_PLAN),
    getAwaitingDays().catch(() => 2),
    getQuickNotes().catch(() => ""),
    getAutomationPrefs().catch(() => DEFAULT_AUTOMATIONS),
    getAutomationState().catch((): AutomationState => ({})),
    getAutoReadEmailRules().catch(() => []),
    getNewsletterRules().catch(() => []),
    getCustomCategories().catch(() => []),
    openTasks().catch((e: Error) => e),
    canEmails ? syncEmails(token).catch((e: Error) => e) : Promise.resolve(null),
  ]);

  const urgentRaw = Array.isArray(tasks) ? tasks.filter((t) => t.bucket === "overdue" || t.bucket === "today") : [];
  const listIds = [...new Set(urgentRaw.map((t) => t.listId).filter(Boolean))];
  const urgentIds = urgentRaw.map((t) => t.id);

  // Rodada 2: timeline (depende de selected), waiting (depende de awaitingDays), newsletters (busca direta), statuses e origins (dependem de tasks)
  const [today, waiting, directNewsletters, origins, ...statusEntries] = await Promise.all([
    token ? timeline(token, new Date(), 1, selected) : Promise.resolve(null),
    canEmails && email ? awaitingReply(token, email, awaitingDays).catch(() => null) : Promise.resolve(null),
    canNewsletters && newsletterRules.length > 0 ? searchNewsletterEmails(token, newsletterRules).catch(() => null) : Promise.resolve(null),
    canEmails && urgentIds.length > 0
      ? originsByTask(urgentIds).catch(() => ({}) as Awaited<ReturnType<typeof originsByTask>>)
      : Promise.resolve({} as Awaited<ReturnType<typeof originsByTask>>),
    ...listIds.map(async (id) => [id, (await cachedListStatuses(id).catch(() => [])).map((x) => x.status)] as const),
  ]);
  const statuses: Record<string, string[]> = Object.fromEntries(statusEntries);

  const now = new Date();
  const tz = today?.tz ?? DEFAULT_TZ;
  const hour = Number(now.toLocaleString("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: tz }));
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const first = session?.user?.name?.split(" ")[0] ?? "";
  const dateLabel = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: tz });
  const fmt = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: tz });

  const urgent = Array.isArray(tasks) ? tasks.filter((t) => t.bucket === "overdue" || t.bucket === "today") : [];
  const overdue = Array.isArray(tasks) ? tasks.filter((t) => t.bucket === "overdue").length : 0;
  const dueToday = Array.isArray(tasks) ? tasks.filter((t) => t.bucket === "today").length : 0;
  const account = session?.user?.email ?? "";
  const actions = mail && !(mail instanceof Error) ? mail.emails.filter((e) => filaOf(e.category) === "acao" && e.unread && e.inInbox !== false) : [];
  const newsletterSource =
    Array.isArray(directNewsletters)
      ? directNewsletters
      : mail && !(mail instanceof Error)
        ? mail.emails.filter((e) => matchesNewsletter(e, newsletterRules))
        : [];
  const newsletters = newsletterSource.slice(0, 4).map((e) => ({
    id: e.id,
    threadId: e.threadId,
    sender: e.sender,
    subject: e.subject,
    snippet: e.snippet,
    receivedAt: e.receivedAt.toISOString(),
    when: shortDate(e.receivedAt, now, tz),
    unread: e.unread,
    url: gmailThreadUrl(account, e.threadId),
  }));
  const nextEvent = today?.events.find((e) => !e.allDay && e.start > now);

  // Summary and alerts: a source that failed is null, so it is left out instead of showing a false zero.
  const tasksOk = Array.isArray(tasks);
  const mailOk = !!mail && !(mail instanceof Error);
  const oldestOverdueDays = Array.isArray(tasks)
    ? Math.max(0, ...tasks.filter((t) => t.bucket === "overdue" && t.due).map((t) => Math.floor((now.getTime() - t.due!.getTime()) / 86_400_000)))
    : 0;
  const counts = {
    overdue: tasksOk ? overdue : null,
    dueToday: tasksOk ? dueToday : null,
    actionEmails: mailOk ? actions.length : null,
    awaiting: waiting ? waiting.length : null,
  };
  const summary = summarize({
    eventsCount: today ? today.events.length : null,
    busyHours: today ? busyHours(today.events) : 0,
    nextEventTime: nextEvent ? fmt(nextEvent.start) : null,
    ...counts,
  });
  const todayKey = dayKey(now, tz);
  // null = no access or the database failed; the card says which.
  const canFinance = can(access, "finance");
  const bills = canFinance && email ? await listOpenBills(email.trim().toLowerCase(), todayKey).catch(() => null) : null;
  const billsSoon = bills ? [...bills.overdue, ...bills.upcoming.filter((t) => t.date <= addDaysKey(todayKey, 3))] : [];
  const billCounts = { overdue: bills?.overdue.length ?? 0, soon: billsSoon.length - (bills?.overdue.length ?? 0) };
  const alerts = staticAlerts({ ...counts, oldestOverdueDays, awaitingDays, bills: billCounts });
  const timed = (today?.events ?? [])
    .filter((e) => !e.allDay && e.end > now)
    .map((e) => ({ id: e.id, title: e.title, start: e.start.toISOString(), end: e.end.toISOString() }));


  // Replan proposal and day plan. Both only use what is already loaded above.
  const cachedBriefing = await getCachedDailyBriefing(todayKey).catch(() => null);
  const loadByDay: Record<string, number> = {};
  const overdueTasks = Array.isArray(tasks) ? tasks.filter((t) => t.bucket === "overdue") : [];
  if (Array.isArray(tasks)) {
    for (const t of tasks) {
      if (t.bucket === "overdue" || !t.due) continue;
      const k = dayKey(t.due, tz);
      loadByDay[k] = (loadByDay[k] ?? 0) + 1;
    }
  }
  const replan = planOverdue(
    overdueTasks.slice(0, 50).map((t) => ({ id: t.id, priority: t.priority, dueMs: t.due?.getTime() ?? null })),
    todayKey,
    planPrefs.perDay,
    loadByDay,
  );

  const candidates: Candidate[] = [];
  if (Array.isArray(tasks)) {
    for (const t of urgent.slice(0, 8)) {
      const days = t.due ? Math.max(0, Math.floor((now.getTime() - t.due.getTime()) / 86_400_000)) : 0;
      candidates.push({ id: `task-${t.id}`, kind: "task", title: t.title, minutes: planPrefs.taskMin, score: scoreTask(t.bucket, days, t.priority), url: t.url });
    }
  }
  if (billsSoon.length > 0) {
    candidates.push({ id: "bills", kind: "finance", title: `Pagar ${billsSoon.length} ${billsSoon.length === 1 ? "conta" : "contas"} do Financeiro`, minutes: 20, score: 95 });
  }
  if (mailOk) {
    const dueSoon = mail.emails.filter((e) => {
      if (e.category !== "financeiro" || e.inInbox === false) return false;
      const d = financeDueDays(extractFinance(`${e.subject} ${e.snippet}`).vencimento, now, tz);
      return d !== null && d <= 3;
    }).length;
    if (dueSoon > 0) {
      candidates.push({ id: "finance", kind: "finance", title: `E-mails do financeiro: ${dueSoon} ${dueSoon === 1 ? "vence" : "vencem"} em até 3 dias`, minutes: 20, score: 90 });
    }
    if (actions.length > 0) {
      candidates.push({ id: "mail-actions", kind: "email", title: `Triar ${actions.length} e-mail${actions.length === 1 ? "" : "s"} de ação`, minutes: 15, score: 60 });
    }
  }
  const workStart = zonedMs(todayKey, planPrefs.start, tz);
  const workEnd = zonedMs(todayKey, planPrefs.end, tz);
  const from = Math.max(workStart, Math.ceil(now.getTime() / 300_000) * 300_000);
  const free = freeBlocks(
    (today?.events ?? []).filter((e) => !e.allDay).map((e) => ({ start: e.start.getTime(), end: e.end.getTime() })),
    from,
    workEnd,
    15,
  );
  const placed = suggestPlan(free, candidates);
  const hm = (ms: number) => fmt(new Date(ms));
  const freeMin = Math.round(free.reduce((s, b) => s + (b.end - b.start), 0) / 60_000);
  const planNote = !today
    ? "Conecte a agenda para sugerir blocos."
    : from >= workEnd
      ? `O expediente (${planPrefs.start}–${planPrefs.end}) já terminou.`
      : candidates.length === 0
        ? "Nada pendente para planejar hoje."
        : "Sem horário livre hoje dentro do expediente.";
  const planItems = placed.items.map((i) => ({
    id: i.id,
    kind: i.kind,
    title: i.title,
    minutes: i.minutes,
    startIso: new Date(i.startMs).toISOString(),
    endIso: new Date(i.endMs).toISOString(),
    label: `${hm(i.startMs)}–${hm(i.endMs)}`,
    url: i.url,
    href: i.kind === "email" ? "/emails?categoria=acao&naolidos=1" : i.id === "bills" ? "/financeiro" : i.kind === "finance" ? "/emails?categoria=financeiro" : undefined,
  }));

  const state = (e: { allDay: boolean; start: Date; end: Date }) =>
    e.allDay ? "next" : e.end < now ? "done" : e.start <= now ? "now" : "next";
  const cardClass = {
    done: "border-line bg-bg text-mute",
    now: "border-2 border-primary bg-primary-soft text-ink",
    next: "border-line-strong bg-card text-ink",
  };
  const tag = { done: ["Concluído", "chip-slate"], now: ["Em andamento", "chip-primary"], next: ["A seguir", "chip-blue"] };

  const doneEvents = (today?.events ?? []).filter((e) => !e.allDay && e.end < now).length;
  const totalEvents = (today?.events ?? []).filter((e) => !e.allDay).length;
  const totalGoal = totalEvents + urgent.length;

  const voiceParts: string[] = [
    `${greeting}${first ? `, ${first}` : ""}.`,
    today && today.events.length > 0
      ? `Hoje você tem ${today.events.length} ${today.events.length === 1 ? "compromisso" : "compromissos"} na agenda${nextEvent ? `, o próximo às ${fmt(nextEvent.start)}: ${nextEvent.title}` : ""}.`
      : "Sua agenda está livre hoje.",
    urgent.length > 0
      ? `Você tem ${urgent.length} ${urgent.length === 1 ? "tarefa" : "tarefas"} para hoje ou atrasadas: ${urgent
          .slice(0, 5)
          .map((t, i) => `${i + 1}, ${t.title}`)
          .join(". ")}.`
      : "Nenhuma tarefa pendente para hoje.",
    actions.length > 0
      ? `E ${actions.length} ${actions.length === 1 ? "e-mail de ação" : "e-mails de ação"} por ler.`
      : "",
    billsSoon.length > 0
      ? `No Financeiro, ${billsText(billCounts)}, no total de ${formatCurrencyBRL(billsSoon.reduce((s, b) => s + b.amountCents, 0))}.`
      : "",
  ];
  const voiceScript = voiceParts.filter(Boolean).join(" ");

  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-3 py-4 sm:gap-5 sm:p-4 md:px-8 md:py-8 xl:px-10">
      {/* Hero Bento: Saudação + Resumo/Alertas + 4 KPIs integrados + Anel do dia */}
      <section aria-label="Visão geral de hoje" className="spring-card spring-d1 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="card bento-card flex flex-col justify-between gap-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="m-0 text-xs font-medium capitalize text-mute">{dateLabel}</p>
            <span className="inline-flex items-center gap-1.5 text-xs text-mute">
              Atualizado às {fmt(now)} · <RefreshButton />
            </span>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">
                {greeting}{first && `, ${first}`}
              </h1>
              {summary && <p className="mt-1 mb-0 text-sm text-mute">{summary}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <HomeQuickBar />
              <SpeakDayButton script={voiceScript} />
            </div>
          </div>

          <div className="flex flex-col gap-1 empty:hidden">
            <LiveMeeting events={timed} serverNow={now.toISOString()} windowMin={windowMin} />
            {alerts.length > 0 && (
              <div className="zen-hide flex flex-wrap gap-2">
                {alerts.map((a) => (
                  <Link key={a.id} href={a.href} className={`chip chip-${a.tone} max-w-full whitespace-normal text-left leading-snug no-underline hover:brightness-95`}>
                    {a.label}: {a.text}
                  </Link>
                ))}
              </div>
            )}
            <div className="zen-hide">
              <DailyBriefing
                account={account}
                todayKey={todayKey}
                initialText={cachedBriefing}
                autoGenerate={automationPrefs.autoBriefing}
                payload={{
                  events: (today?.events ?? []).filter((e) => !e.allDay && e.end > now).map((e) => ({ time: fmt(e.start), title: e.title })),
                  tasks: urgent.map((t) => ({ bucket: t.bucket === "overdue" ? "Atrasada" : "Hoje", title: t.title })),
                  emails: actions.map((m) => ({ sender: m.sender, subject: m.subject })),
                }}
              />
            </div>
          </div>

          <div aria-label="Resumo" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="kpi-tile px-3.5 py-2.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">Agenda</div>
              <div className="mt-0.5 font-display text-xl font-bold tabular-nums">
                {today ? today.events.length : "–"}
                {nextEvent && <span className="ml-1 text-xs font-normal text-mute">({fmt(nextEvent.start)})</span>}
              </div>
            </div>
            <div className="kpi-tile px-3.5 py-2.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">Atrasadas</div>
              <div className="mt-0.5 font-display text-xl font-bold tabular-nums" style={Array.isArray(tasks) && overdue > 0 ? { color: "var(--red-fg)" } : undefined}>
                {Array.isArray(tasks) ? overdue : "–"}
              </div>
            </div>
            <div className="kpi-tile px-3.5 py-2.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">Vencem hoje</div>
              <div className="mt-0.5 font-display text-xl font-bold tabular-nums" style={Array.isArray(tasks) && dueToday > 0 ? { color: "var(--amber-fg)" } : undefined}>
                {Array.isArray(tasks) ? dueToday : "–"}
              </div>
            </div>
            <div className="kpi-tile px-3.5 py-2.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">E-mails ação</div>
              <div className="mt-0.5 font-display text-xl font-bold tabular-nums text-primary">
                {mail && !(mail instanceof Error) ? actions.length : "–"}
              </div>
            </div>
          </div>

          {mail && !(mail instanceof Error) && customCategories.length > 0 && (() => {
            const customWithCounts = customCategories
              .map((cat) => ({
                ...cat,
                count: mail.emails.filter((e) => e.category === cat.id).length,
              }))
              .filter((c) => c.count > 0);
            if (customWithCounts.length === 0) return null;
            return (
              <div className="zen-hide flex flex-wrap items-center gap-2 pt-0.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">
                  Destaques:
                </span>
                {customWithCounts.map((c) => (
                  <Link
                    key={c.id}
                    href={`/emails?categoria=${encodeURIComponent(c.id)}`}
                    className={`chip ${c.chip} no-underline transition-transform hover:scale-[1.03]`}
                  >
                    {c.label} · <strong className="ml-1 tabular-nums">{c.count}</strong>
                  </Link>
                ))}
              </div>
            );
          })()}
        </div>

        <DayRing done={doneEvents} total={totalGoal} />
      </section>

      <DailyAutomations
        account={account}
        todayKey={todayKey}
        shouldRunReplan={automationPrefs.autoReplan && replan.length > 0 && automationState.lastReplanDate !== todayKey}
        shouldRunFollowup={
          automationPrefs.autoFollowupTask &&
          Array.isArray(waiting) &&
          waiting.some((w) => !automationState.followupThreads?.[w.threadId])
        }
        replan={replan}
        waiting={(waiting ?? []).map((w) => ({ threadId: w.threadId, to: w.to || w.toAddress, subject: w.subject, dias: w.dias }))}
      />

      <div className="zen-hide">
        <ProactivePlan account={account} todayKey={todayKey} planItems={planItems} replan={replan} />
      </div>

      {/* Bloco central de ação: Fazer agora + Plano do dia */}
      <div className="spring-card spring-d2 grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <TodayTasks
            tasks={urgent.map((t) => ({ id: t.id, title: t.title, list: t.list, listId: t.listId, status: t.status, bucket: t.bucket, url: t.url, origin: origins[t.id] ? { emailId: origins[t.id].emailId, subject: origins[t.id].subject, url: gmailThreadUrl(account, origins[t.id].threadId) } : undefined }))}
            statuses={statuses}
            tasksError={tasks instanceof Error ? tasks.message : null}
            replan={replan}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
          <DayPlan
            items={planItems}
            unplaced={placed.unplaced.map((c) => c.title)}
            note={planNote}
            freeLabel={`${freeMin >= 60 ? `${Math.floor(freeMin / 60)}h${freeMin % 60 ? ` ${freeMin % 60}min` : ""}` : `${freeMin} min`} livres no expediente (${planPrefs.start}–${planPrefs.end})`}
          />
          {canFinance && <HomeBills bills={bills} todayKey={todayKey} />}
          <QuickNotes initialText={quickNotes} />
        </div>
      </div>

      {/* Base: Linha do tempo + E-mails que pedem ação */}
      <div className="spring-card spring-d3 grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <section className="card bento-card min-w-0 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">Linha do tempo de hoje</h2>
            <Link href="/semana" className="text-sm font-semibold">Ver semana</Link>
          </div>
          {!today && <Reconnect what="Agenda" />}
          {today && today.events.length === 0 && <p className="text-mute">Nenhum compromisso hoje.</p>}
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {today?.events.map((e) => {
              const s = state(e);
              return (
                <li key={e.id} className="flex items-stretch gap-2.5 sm:gap-4">
                  <div className="w-[46px] shrink-0 pt-3 text-right text-xs tabular-nums text-mute sm:w-[52px] sm:text-[13px]">
                    {e.allDay ? (
                      <div className="font-semibold text-ink">Dia</div>
                    ) : (
                      <>
                        <div className="font-semibold text-ink">{fmt(e.start)}</div>
                        <div>{fmt(e.end)}</div>
                      </>
                    )}
                  </div>
                  <a
                    href={e.link ?? undefined}
                    target={e.link ? "_blank" : undefined}
                    rel={e.link ? "noopener noreferrer" : undefined}
                    className={`block min-w-0 flex-1 rounded-2xl border px-3 py-2.5 no-underline transition-colors sm:px-3.5 sm:py-3 ${e.link ? "hover:border-primary" : ""} ${cardClass[s]}`}
                  >
                    <span className="flex flex-wrap items-start justify-between gap-1.5 sm:flex-nowrap sm:gap-2">
                      <span className="min-w-0 break-words font-semibold">{e.title}</span>
                      <span className={`chip shrink-0 ${tag[s][1]}`}>{tag[s][0]}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-mute">{e.calendar}</span>
                    {e.link && <span className="sr-only">Abre no Google Agenda, em nova aba</span>}
                  </a>
                </li>
              );
            })}
          </ol>
        </section>

        {canEmails && <section className="zen-hide card bento-card min-w-0 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">E-mails que pedem ação</h2>
            {mail && !(mail instanceof Error) && <span className="text-[13px] text-mute">{actions.length} não lidos</span>}
          </div>
          {mail instanceof Error && <RetryNotice message={`Gmail indisponível: ${mail.message}`} />}
          {mail && !(mail instanceof Error) && (
            <HomeActionEmails
              initialTotal={actions.length}
              autoReadRules={autoReadRules}
              todayKey={todayKey}
              initialItems={actions.slice(0, 8).map((m) => ({
                id: m.id,
                threadId: m.threadId,
                sender: m.sender,
                subject: m.subject,
                snippet: m.snippet,
                url: gmailThreadUrl(account, m.threadId),
              }))}
            />
          )}
        </section>}
      </div>

      {canNewsletters && (Array.isArray(directNewsletters) || mailOk) && (
        <div className="zen-hide spring-card spring-d3">
          <NewsletterPlayer items={newsletters} rules={newsletterRules} mode="compact" />
        </div>
      )}
    </main>
  );
}
