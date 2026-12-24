import { cache, Suspense } from "react";
import { auth, signOut } from "@/auth";
import { getCurrentUserAccess } from "@/lib/access";
import { can } from "@/lib/access-policy";
import { primaryTz, upcomingTimed } from "@/lib/calendar";
import { urgentTasksCount } from "@/lib/clickup";
import { unreadActionCount } from "@/lib/gmail";
import { getMeetingWindow, getSelectedCalendars } from "@/lib/prefs";
import { DEFAULT_TZ } from "@/lib/task-dates";
import AlertsPopup from "@/components/alerts-popup";
import AssistantDrawer, { AssistantTrigger } from "@/components/assistant-drawer";
import AudioMiniPlayer from "@/components/audio-mini-player";
import CommandPalette, { CommandTrigger } from "@/components/command-palette";
import MeetingBanner from "@/components/meeting-banner";
import { MvaBrand } from "@/components/mva-brand";
import NavLinks from "@/components/nav-links";
import NewCalendarEventModal from "@/components/new-calendar-event-modal";
import QuickDictate from "@/components/quick-dictate";
import RouteAccessGuard from "@/components/route-access-guard";
import ShortcutsModal from "@/components/shortcuts-modal";
import SidebarShell, { type SidebarMeeting } from "@/components/sidebar-shell";
import ThemeToggle from "@/components/theme-toggle";
import VoiceAssistantMode, { VoiceModeTrigger } from "@/components/voice-assistant-mode";

function Brand() {
  return <MvaBrand showSub={false} />;
}

function SignOut() {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
    >
      <button type="submit" className="btn spring-btn min-h-9 px-2.5 text-xs md:min-h-10 md:px-3 md:text-[13px]">Sair</button>
    </form>
  );
}

const getLayoutChromeData = cache(async () => {
  const [session, access] = await Promise.all([auth(), getCurrentUserAccess()]);
  const token = can(access, "agenda") ? session?.accessToken : undefined;
  const [mailCount, taskCount, windowMin, selected, tz] = await Promise.all([
    can(access, "emails") ? unreadActionCount().catch(() => 0) : 0,
    can(access, "tasks") ? urgentTasksCount().catch(() => 0) : 0,
    getMeetingWindow().catch(() => 30),
    getSelectedCalendars().catch(() => null),
    token ? primaryTz(token).catch(() => DEFAULT_TZ) : Promise.resolve(DEFAULT_TZ),
  ]);
  const meetings = token ? await upcomingTimed(token, selected).catch(() => []) : [];
  const badges: Record<string, number> = { "/": taskCount, "/emails": mailCount };

  const nowMs = Date.now();
  const nextRaw = meetings[0];
  const nextMeeting: SidebarMeeting | null = nextRaw
    ? {
        title: nextRaw.title,
        isNow: new Date(nextRaw.start).getTime() <= nowMs,
        timeLabel: new Date(nextRaw.start).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: tz }),
      }
    : null;

  return { badges, meetings, windowMin, nextMeeting, taskCount, mailCount };
});

async function SidebarWithData({
  userName,
  allowedModules,
  isAdmin,
}: {
  userName: string;
  allowedModules: string[];
  isAdmin: boolean;
}) {
  const { badges, nextMeeting } = await getLayoutChromeData();
  return (
    <SidebarShell
      badges={badges}
      nextMeeting={nextMeeting}
      userName={userName}
      themeToggle={<ThemeToggle />}
      signOut={<SignOut />}
      allowedModules={allowedModules}
      isAdmin={isAdmin}
    />
  );
}

async function BottomNavWithData({ allowedModules, isAdmin }: { allowedModules: string[]; isAdmin: boolean }) {
  const { badges } = await getLayoutChromeData();
  return <NavLinks variant="bottom" badges={badges} allowedModules={allowedModules} isAdmin={isAdmin} />;
}

async function LiveMeetingBanner() {
  const { meetings, windowMin } = await getLayoutChromeData();
  return <MeetingBanner events={meetings} serverNow={new Date().toISOString()} windowMin={windowMin} />;
}

async function LiveAlertsPopup() {
  const { meetings, windowMin, taskCount, mailCount } = await getLayoutChromeData();
  return (
    <AlertsPopup
      events={meetings}
      serverNow={new Date().toISOString()}
      windowMin={windowMin}
      taskCount={taskCount}
      mailCount={mailCount}
    />
  );
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.accessToken || session?.error === "RefreshAccessTokenError") {
    return <>{children}</>;
  }
  const name = session.user?.name ?? "Usuário";
  const access = await getCurrentUserAccess();

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip md:flex-row">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-20 focus:rounded-xl focus:bg-card focus:px-4 focus:py-2 focus:font-semibold"
      >
        Pular para o conteúdo
      </a>
      <Suspense
        fallback={
          <SidebarShell
            badges={{}}
            nextMeeting={null}
            userName={name}
            themeToggle={<ThemeToggle />}
            signOut={<SignOut />}
            allowedModules={access.allowedModules}
            isAdmin={access.isAdmin}
          />
        }
      >
        <SidebarWithData userName={name} allowedModules={access.allowedModules} isAdmin={access.isAdmin} />
      </Suspense>

      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line bg-card/92 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 backdrop-blur-md md:hidden">
        <div className="min-w-0 shrink-0">
          <Brand />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <VoiceModeTrigger compact />
          <AssistantTrigger compact />
          <CommandTrigger compact />
          <ThemeToggle />
          <SignOut />
        </div>
      </header>

      <div className="min-w-0 flex-1 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <Suspense fallback={null}>
          <LiveMeetingBanner />
        </Suspense>
        <div id="conteudo" tabIndex={-1} className="page-enter outline-none">
          <RouteAccessGuard
            allowedModules={access.allowedModules}
            isAdmin={access.isAdmin}
            active={access.active}
            unavailable={access.unavailable}
          >
            {children}
          </RouteAccessGuard>
        </div>
      </div>

      <Suspense
        fallback={<NavLinks variant="bottom" badges={{}} allowedModules={access.allowedModules} isAdmin={access.isAdmin} />}
      >
        <BottomNavWithData allowedModules={access.allowedModules} isAdmin={access.isAdmin} />
      </Suspense>
      <Suspense fallback={null}>
        <LiveAlertsPopup />
      </Suspense>
      <CommandPalette allowedModules={access.allowedModules} isAdmin={access.isAdmin} />
      <AssistantDrawer />
      <VoiceAssistantMode />
      <QuickDictate />
      <AudioMiniPlayer />
      <ShortcutsModal />
      <NewCalendarEventModal />
    </div>
  );
}
