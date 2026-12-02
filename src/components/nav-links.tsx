"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type NavItem = {
  href: string;
  label: string;
  sideLabel: string;
  badgeLabel: string;
  icon: string;
  group: "rotina" | "comunicacao" | "workspace" | "sistema";
};

type NavGroup = {
  id: NavItem["group"];
  label: string;
};

const NAV_GROUPS: NavGroup[] = [
  { id: "rotina", label: "Dia a Dia" },
  { id: "comunicacao", label: "Comunicação" },
  { id: "workspace", label: "Workspace" },
  { id: "sistema", label: "Sistema" },
];

const LINKS: NavItem[] = [
  {
    href: "/",
    label: "Hoje",
    sideLabel: "Hoje",
    badgeLabel: "tarefas atrasadas ou para hoje",
    icon: "M3 4h18v17H3zM8 2v4M16 2v4M3 10h18",
    group: "rotina",
  },
  {
    href: "/semana",
    label: "Semana",
    sideLabel: "Semana",
    badgeLabel: "",
    icon: "M3 4h18v17H3zM8 2v4M16 2v4M3 10h18M8 14h2M14 14h2M8 18h2",
    group: "rotina",
  },
  {
    href: "/clickup",
    label: "ClickUp",
    sideLabel: "ClickUp",
    badgeLabel: "",
    icon: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
    group: "rotina",
  },
  {
    href: "/financeiro",
    label: "Finanças",
    sideLabel: "Financeiro",
    badgeLabel: "",
    icon: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
    group: "rotina",
  },
  {
    href: "/emails",
    label: "E-mails",
    sideLabel: "E-mails",
    badgeLabel: "e-mails de ação não lidos",
    icon: "M3 6h18v12H3zM3 7l9 6 9-6",
    group: "comunicacao",
  },
  {
    href: "/newsletters",
    label: "News",
    sideLabel: "Newsletters",
    badgeLabel: "",
    icon: "M4 5h16v14H4zM8 9h8M8 13h5M16 13v2",
    group: "comunicacao",
  },
  {
    href: "/drive",
    label: "Drive",
    sideLabel: "Drive",
    badgeLabel: "",
    icon: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8",
    group: "workspace",
  },
  {
    href: "/github",
    label: "GitHub",
    sideLabel: "GitHub",
    badgeLabel: "",
    icon: "M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21",
    group: "workspace",
  },
  {
    href: "/conhecimento",
    label: "Conhec.",
    sideLabel: "Conhecimento",
    badgeLabel: "",
    icon: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5z",
    group: "workspace",
  },
  {
    href: "/indicadores",
    label: "Indic.",
    sideLabel: "Indicadores",
    badgeLabel: "",
    icon: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    group: "workspace",
  },
  {
    href: "/configuracoes",
    label: "Config.",
    sideLabel: "Configurações",
    badgeLabel: "",
    icon: "M3 6h9M16 6h5M3 12h5M12 12h9M3 18h11M18 18h3M14 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M10 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M16 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
    group: "sistema",
  },
];

const ADMIN_LINK: NavItem = {
  href: "/admin",
  label: "Admin",
  sideLabel: "Administração",
  badgeLabel: "",
  icon: "M12 2l7 4v6c0 5-3.5 9-7 10-3.5-1-7-5-7-10V6l7-4zM9 12l2 2 4-4",
  group: "sistema",
};

const EMAIL_QUEUES = [
  { href: "/emails?categoria=acao", label: "Ação", color: "var(--cat-acao)" },
  { href: "/emails?categoria=financeiro", label: "Financeiro", color: "var(--cat-financeiro)" },
];

const STORAGE_KEY = "myview:nav-collapsed-groups";
const PINNED_KEY = "myview:nav-pinned";
const MOBILE_PRIMARY_HREFS = ["/", "/emails", "/newsletters", "/clickup"];

export default function NavLinks({
  variant,
  badges = {},
  collapsed = false,
  allowedModules,
  isAdmin = false,
}: {
  variant: "side" | "bottom";
  badges?: Record<string, number>;
  collapsed?: boolean;
  allowedModules?: string[];
  isAdmin?: boolean;
}) {
  const path = usePathname();
  const side = variant === "side";
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [pinnedHrefs, setPinnedHrefs] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!side) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setCollapsedGroups(parsed as Record<string, boolean>);
        }
      }
      const rawPinned = localStorage.getItem(PINNED_KEY);
      if (rawPinned) {
        const parsedPinned = JSON.parse(rawPinned);
        if (Array.isArray(parsedPinned)) {
          setPinnedHrefs(parsedPinned.filter((x): x is string => typeof x === "string").slice(0, 5));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [side]);

  // Close mobile bottom sheet when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [path]);

  const visibleLinks = useMemo(
    () => [
      ...(allowedModules ? LINKS.filter((l) => allowedModules.includes(l.href)) : LINKS),
      ...(isAdmin ? [ADMIN_LINK] : []),
    ],
    [allowedModules, isAdmin],
  );

  const groupedSections = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        items: visibleLinks.filter((item) => item.group === g.id),
      })).filter((g) => g.items.length > 0),
    [visibleLinks],
  );

  const pinnedItems = useMemo(
    () =>
      pinnedHrefs
        .map((href) => visibleLinks.find((l) => l.href === href))
        .filter((x): x is NavItem => Boolean(x)),
    [pinnedHrefs, visibleLinks],
  );

  const persistGroups = (next: Record<string, boolean>) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const togglePin = (href: string) => {
    setPinnedHrefs((prev) => {
      const exists = prev.includes(href);
      const next = exists ? prev.filter((x) => x !== href) : [...prev, href].slice(0, 5);
      try {
        localStorage.setItem(PINNED_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      persistGroups(next);
      return next;
    });
  };

  const allCollapsed =
    groupedSections.length > 0 && groupedSections.every((g) => Boolean(collapsedGroups[g.id]));

  const toggleAllGroups = () => {
    const next: Record<string, boolean> = {};
    for (const g of groupedSections) {
      next[g.id] = !allCollapsed;
    }
    setCollapsedGroups(next);
    persistGroups(next);
  };

  const renderLinkItem = (l: NavItem, { showPinButton = false, hideEmailQueues = false } = {}) => {
    const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
    const count = badges[l.href] ?? 0;
    const badgeTitle = count > 0 && l.badgeLabel ? `${count} ${l.badgeLabel}` : undefined;
    const text = side ? l.sideLabel : l.label;
    const isPinned = pinnedHrefs.includes(l.href);
    const base = side
      ? `relative flex min-w-0 flex-1 items-center rounded-xl py-2 text-[14px] no-underline ${collapsed ? "justify-center px-2" : "gap-2.5 px-2.5"}`
      : "relative flex min-h-11 min-w-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] leading-tight tracking-tight no-underline";

    return (
      <div key={l.href} className={`flex flex-col ${side ? "min-w-0" : "min-w-[52px] flex-1 shrink-0"}`}>
        <div className={side && !collapsed && showPinButton ? "group/item relative flex items-center" : "flex items-center"}>
          <Link
            href={l.href}
            title={collapsed ? (badgeTitle ? `${text} (${badgeTitle})` : text) : undefined}
            aria-label={!side || collapsed ? l.sideLabel : undefined}
            aria-current={active ? "page" : undefined}
            className={`${base} spring-btn ${active ? "bg-primary-soft font-semibold text-primary-ink" : "font-medium text-mute hover:bg-primary-soft hover:text-ink"}`}
          >
            {side && active && !collapsed && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-primary"
              />
            )}
            <span className="relative inline-flex shrink-0">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={l.icon} />
              </svg>
              {(!side || collapsed) && count > 0 && (
                <span
                  title={badgeTitle}
                  className={`chip ${l.href === "/" ? "chip-red" : "chip-violet"} absolute -right-2.5 -top-1 min-w-4 justify-center px-1 py-0 text-[9px] leading-4`}
                >
                  {count > 99 ? "99+" : count}
                  <span className="sr-only"> pendentes</span>
                </span>
              )}
            </span>
            {(!side || !collapsed) && <span className="max-w-full truncate">{text}</span>}
            {side && !collapsed && count > 0 && (
              <span
                title={badgeTitle}
                className={`chip ${l.href === "/" ? "chip-red" : "chip-violet"} ml-auto min-w-5 justify-center px-1.5 py-0 text-[11px]`}
              >
                {count > 99 ? "99+" : count}
                <span className="sr-only"> {l.badgeLabel}</span>
              </span>
            )}
          </Link>

          {side && !collapsed && showPinButton && (
            <button
              type="button"
              onClick={() => togglePin(l.href)}
              title={isPinned ? "Desafixar dos favoritos" : "Fixar no topo da sidebar"}
              aria-label={isPinned ? `Desafixar ${l.sideLabel}` : `Fixar ${l.sideLabel}`}
              className={`ml-0.5 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-xs transition-opacity ${
                isPinned
                  ? "text-primary opacity-100 hover:bg-primary-soft"
                  : "text-mute opacity-0 hover:bg-primary-soft hover:text-primary-ink group-hover/item:opacity-100 focus:opacity-100"
              }`}
            >
              {isPinned ? "★" : "☆"}
            </button>
          )}
        </div>

        {side && !collapsed && !hideEmailQueues && l.href === "/emails" && (
          <div className="mt-0.5 flex flex-wrap gap-1.5 pl-8 pr-2 pb-1">
            {EMAIL_QUEUES.map((q) => (
              <Link
                key={q.href}
                href={q.href}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-mute no-underline transition-colors hover:bg-primary-soft hover:text-ink"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: q.color }} aria-hidden="true" />
                {q.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Mobile bottom bar: 4 core tabs + "Menu" button opening categorized bottom sheet
  if (!side) {
    const primaryTabs = MOBILE_PRIMARY_HREFS
      .map((href) => visibleLinks.find((l) => l.href === href))
      .filter((x): x is NavItem => Boolean(x));
    const displayTabs = primaryTabs.length > 0 ? primaryTabs.slice(0, 4) : visibleLinks.slice(0, 4);
    const hasMore = visibleLinks.length > displayTabs.length;
    const activeInMore =
      hasMore &&
      !displayTabs.some((t) => (t.href === "/" ? path === "/" : path.startsWith(t.href)));

    return (
      <>
        <nav
          aria-label="Principal"
          className="fixed inset-x-0 bottom-0 z-20 flex items-center border-t border-line bg-card/95 px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
        >
          {displayTabs.map((l) => renderLinkItem(l))}

          {hasMore && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Abrir menu completo"
              className={`spring-btn relative flex min-h-11 min-w-[56px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border-0 bg-transparent px-1 text-[10px] leading-tight tracking-tight ${
                mobileMenuOpen || activeInMore
                  ? "bg-primary-soft font-semibold text-primary-ink"
                  : "font-medium text-mute"
              }`}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              <span>Menu</span>
            </button>
          )}
        </nav>

        {/* Mobile Bottom Sheet com todas as categorias */}
        {mobileMenuOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu completo de navegação"
            className="fixed inset-0 z-40 flex items-end bg-black/45 backdrop-blur-[2px] md:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <div className="kb-card-enter flex max-h-[82vh] w-full flex-col gap-4 overflow-y-auto rounded-t-[26px] border-t border-line-strong bg-card p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="kicker">Navegação & Ações</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Fechar menu"
                  className="spring-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-line bg-bg text-mute"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.dispatchEvent(new CustomEvent("myview:open-new-event"));
                  }}
                  className="btn btn-primary spring-btn min-h-10 px-2 py-1.5 text-xs"
                >
                  📅 + Evento
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.dispatchEvent(new CustomEvent("myview:open-new-task"));
                  }}
                  className="btn spring-btn min-h-10 px-2 py-1.5 text-xs"
                >
                  ✓ + Tarefa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.dispatchEvent(new CustomEvent("myview:open-quick-dictate"));
                  }}
                  className="btn spring-btn min-h-10 px-2 py-1.5 text-xs"
                >
                  🎤 Ditar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.dispatchEvent(new CustomEvent("myview:open-command-palette"));
                  }}
                  className="btn spring-btn min-h-10 px-2 py-1.5 text-xs"
                >
                  🔍 Buscar
                </button>
              </div>

              <div className="flex flex-col gap-4">
                {groupedSections.map((group) => (
                  <div key={group.id} className="flex flex-col gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-mute">
                      {group.label}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((item) => {
                        const active = item.href === "/" ? path === "/" : path.startsWith(item.href);
                        const count = badges[item.href] ?? 0;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`spring-btn flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-semibold no-underline ${
                              active
                                ? "border-primary/40 bg-primary-soft text-primary-ink"
                                : "border-line bg-bg text-ink"
                            }`}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d={item.icon} />
                            </svg>
                            <span className="truncate">{item.sideLabel}</span>
                            {count > 0 && (
                              <span className="chip chip-violet ml-auto px-1.5 py-0 text-[10px]">
                                {count > 99 ? "99+" : count}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <nav aria-label="Principal" className="flex flex-col gap-2">
      {/* Bloco de Favoritos Fixados */}
      {!collapsed && pinnedItems.length > 0 && (
        <div className="mb-1 flex flex-col gap-0.5 rounded-2xl border border-line bg-bg/80 p-2">
          <div className="flex items-center justify-between px-1.5 pb-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-primary-ink">
              ★ Fixados
            </span>
          </div>
          {pinnedItems.map((item) => renderLinkItem(item, { showPinButton: true, hideEmailQueues: true }))}
        </div>
      )}

      {!collapsed && groupedSections.length > 1 && (
        <div className="flex items-center justify-between px-1 pb-0.5">
          <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-mute/80">
            Navegação
          </span>
          <button
            type="button"
            onClick={toggleAllGroups}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-mute transition-colors hover:bg-primary-soft hover:text-primary-ink"
            title={allCollapsed ? "Expandir todas as categorias" : "Recolher todas as categorias"}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {allCollapsed ? (
                <path d="M7 15l5 5 5-5M7 9l5-5 5 5" />
              ) : (
                <path d="M7 20l5-5 5 5M7 4l5 5 5-5" />
              )}
            </svg>
            <span>{allCollapsed ? "Expandir tudo" : "Juntar menus"}</span>
          </button>
        </div>
      )}

      {groupedSections.map((group, groupIndex) => {
        const isCollapsed = Boolean(collapsedGroups[group.id]);
        const hasActive = group.items.some((item) =>
          item.href === "/" ? path === "/" : path.startsWith(item.href),
        );
        const groupBadgeTotal = group.items.reduce((sum, item) => sum + (badges[item.href] ?? 0), 0);

        if (collapsed) {
          return (
            <div
              key={group.id}
              className={`flex flex-col gap-1 ${groupIndex > 0 ? "border-t border-line/70 pt-2" : ""}`}
            >
              {group.items.map((item) => renderLinkItem(item))}
            </div>
          );
        }

        return (
          <div key={group.id} className="flex flex-col">
            <button
              type="button"
              onClick={() => toggleGroup(group.id)}
              aria-expanded={!isCollapsed}
              className={`group flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-primary-soft/60 ${
                isCollapsed && hasActive ? "bg-primary-soft/50 text-primary-ink" : "text-mute hover:text-ink"
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`shrink-0 transition-transform duration-200 ${isCollapsed ? "-rotate-90" : "rotate-0"}`}
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
                <span className="truncate text-[10.5px] font-bold uppercase tracking-[0.09em]">
                  {group.label}
                </span>
                {isCollapsed && hasActive && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                    title="Página ativa neste grupo"
                    aria-hidden="true"
                  />
                )}
              </span>

              <span className="inline-flex shrink-0 items-center gap-1">
                {isCollapsed && groupBadgeTotal > 0 && (
                  <span className="chip chip-violet min-w-4 justify-center px-1.5 py-0 text-[10px]">
                    {groupBadgeTotal > 99 ? "99+" : groupBadgeTotal}
                  </span>
                )}
                {isCollapsed && (
                  <span className="text-[10px] font-medium text-mute/70 tabular-nums">
                    {group.items.length}
                  </span>
                )}
              </span>
            </button>

            {!isCollapsed && (
              <div className="flex flex-col gap-0.5 pt-1 pb-1">
                {group.items.map((item) => renderLinkItem(item, { showPinButton: true }))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
