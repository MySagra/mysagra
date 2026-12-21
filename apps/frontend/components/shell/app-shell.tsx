"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLinkStatus } from "next/link";
import {
  ConciergeBellIcon,
  ListChecksIcon,
  LoaderIcon,
  MenuIcon,
  ReceiptTextIcon,
  SearchIcon,
  Settings2Icon,
  WalletIcon,
  WifiOffIcon,
} from "lucide-react";
import { OrderFinder } from "@/components/live/order-finder";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { LiveEventsProvider, useLiveStatus } from "./live-events";
import { isActive, navFor } from "./nav";
import { useSagra } from "./sagra-context";
import { UserMenu } from "./user-menu";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <LiveEventsProvider>
      <Shell>{children}</Shell>
    </LiveEventsProvider>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const mode = pathname.startsWith("/live") ? "live" : "manage";
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [finderOpen, setFinderOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  // Operators have Servizio only: no Allestimento, so no switch between the two
  const { sagraName, can } = useSagra();
  const router = useRouter();

  // Servizio: "/" opens the order search from anywhere outside a field
  useEffect(() => {
    if (mode !== "live") return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) &&
        !target.isContentEditable
      ) {
        e.preventDefault();
        setFinderOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  /** An order picked opens in Servizio's order sheet (?order=), keeping the filters in the URL. */
  const openOrder = (id: string) => {
    const next = new URLSearchParams(window.location.search);
    next.set("order", id);
    router.replace(`/live?${next}`, { scroll: false });
  };

  return (
    <div className="min-h-svh">
      <TopBar
        mode={mode}
        // One search per mode: tonight's orders in Servizio, everything in Allestimento (Ctrl+K: always everything)
        onSearch={() =>
          mode === "live" ? setFinderOpen(true) : setPaletteOpen(true)
        }
        onMenu={() => setNavOpen(true)}
      />
      <ConnectionBanner />
      <div className="flex">
        {mode === "manage" && can.manage && (
          <aside className="sticky top-14 hidden h-[calc(100svh-3.5rem)] w-64 shrink-0 overflow-y-auto border-r border-border lg:block">
            <SideNav />
          </aside>
        )}
        {/* Below lg the mode switch floats at the bottom: leave it room */}
        <main
          key={mode}
          className={cn(
            "min-w-0 flex-1 animate-in fade-in-0 slide-in-from-bottom-1 duration-200",
            can.manage && "max-lg:pb-[calc(5rem+env(safe-area-inset-bottom))]",
          )}
        >
          {children}
        </main>
      </div>

      {/*
        Phones and tablets: the side menu holds the sections of the current mode. It stays open
        until the chosen page is ready, then slides away over it: the old page never flashes.
      */}
      <Suspense>
        <CloseOnNavigate onNavigate={() => setNavOpen(false)} />
      </Suspense>
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="w-72 bg-background p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="flex h-14 items-center border-b border-border px-4">
            <Brand name={sagraName} onClick={() => setNavOpen(false)} />
          </div>
          {mode === "manage" && can.manage ? (
            <SideNav onNavigate={() => setNavOpen(false)} />
          ) : (
            <Suspense>
              <LiveNav onNavigate={() => setNavOpen(false)} />
            </Suspense>
          )}
        </SheetContent>
      </Sheet>

      {can.manage && <ModeBar mode={mode} />}

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      {mode === "live" && (
        <OrderFinder
          open={finderOpen}
          onOpenChange={setFinderOpen}
          onPick={openOrder}
        />
      )}
    </div>
  );
}

/** Calls back once the URL (path or query) has changed: the new page is on screen. */
function CloseOnNavigate({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const url = `${pathname}?${params.toString()}`;
  const last = useRef(url);
  useEffect(() => {
    if (last.current === url) return;
    last.current = url;
    onNavigate();
  }, [url, onNavigate]);
  return null;
}

/** A spinner on the menu item whose page is loading. */
function LinkPending() {
  const { pending } = useLinkStatus();
  return (
    <LoaderIcon
      aria-hidden
      className={cn(
        "ml-auto size-4 animate-spin text-muted-foreground transition-opacity",
        pending ? "opacity-100" : "opacity-0",
      )}
    />
  );
}

function TopBar({
  mode,
  onSearch,
  onMenu,
}: {
  mode: "live" | "manage";
  onSearch: () => void;
  onMenu: () => void;
}) {
  const { t } = useI18n();
  const { sagraName, can } = useSagra();

  return (
    <header className="sticky top-0 z-40 grid h-14 grid-cols-[5.5rem_minmax(0,1fr)_5.5rem] items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur-sm sm:px-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-6">
      {/* Phones and tablets: menu, where you are, search and account. Same width both sides, so the title stays centred. */}
      <Button
        variant="ghost"
        size="icon"
        className="justify-self-start lg:hidden"
        onClick={onMenu}
        aria-label={t.shell.openMenu}
      >
        <MenuIcon />
      </Button>
      <Suspense fallback={<span />}>
        <SectionTitle mode={mode} className="lg:hidden" />
      </Suspense>

      {/* Desktop: name left, the switch in the middle of the bar, search and account right */}
      <Brand name={sagraName} className="justify-self-start max-lg:hidden" />
      <div className="max-lg:hidden">
        {can.manage && <ModeSwitch mode={mode} />}
      </div>

      <div className="flex min-w-0 items-center justify-end gap-3">
        {/* The search of the mode: a pill on desktop, just the icon on phones; both open it as an overlay */}
        <button
          type="button"
          onClick={onSearch}
          className="h-10 w-56 min-w-0 shrink items-center gap-2 rounded-full border border-input bg-card pr-1.5 pl-3.5 text-sm text-muted-foreground transition-colors hover:border-foreground max-lg:hidden lg:flex"
        >
          <SearchIcon className="size-4" />
          <span className="flex-1 truncate text-left">
            {mode === "live" ? t.live.searchLabel : t.shell.searchShort}
          </span>
          {mode === "live" && <Kbd>/</Kbd>}
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onSearch}
          aria-label={mode === "live" ? t.live.searchLabel : t.shell.searchShort}
        >
          <SearchIcon />
        </Button>
        <UserMenu />
      </div>
    </header>
  );
}

/** The section on screen, centred in the phone bar. */
function SectionTitle({
  mode,
  className,
}: {
  mode: "live" | "manage";
  className?: string;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const params = useSearchParams();
  const { user, sagraName, can } = useSagra();
  let title = sagraName;
  if (mode === "live")
    title =
      liveSections(t, can.manage).find((s) => s.id === liveTab(params.get("tab"), can.manage))?.label ??
      t.modes.live;
  else
    title =
      navFor(user.role)
        .find((i) => isActive(pathname, i.href))
        ?.label(t) ?? t.modes.manage;
  return (
    <p
      className={cn(
        "truncate text-center font-heading text-base font-bold",
        className,
      )}
    >
      {title}
    </p>
  );
}

type LiveTab = "takings" | "orders" | "soldout";

function liveSections(t: ReturnType<typeof useI18n>["t"], withTakings: boolean) {
  const all = [
    { id: "takings" as LiveTab, label: t.live.tabTakings, icon: WalletIcon },
    { id: "orders" as LiveTab, label: t.live.tabOrders, icon: ReceiptTextIcon },
    {
      id: "soldout" as LiveTab,
      label: t.live.tabSoldOut,
      icon: ListChecksIcon,
    },
  ];
  return withTakings ? all : all.filter((s) => s.id !== "takings");
}

/** The Servizio section in the URL; the first one is the default (Incassi, or Ordini for operators). */
function liveTab(value: string | null, withTakings: boolean): LiveTab {
  if (value === "soldout") return value;
  return value === "orders" || !withTakings ? "orders" : "takings";
}

/** Servizio on phones: one section at a time, picked here (filters and the open order are kept). */
function LiveNav({ onNavigate }: { onNavigate: () => void }) {
  const { t } = useI18n();
  const params = useSearchParams();
  const { can } = useSagra();
  const tab = liveTab(params.get("tab"), can.manage);
  const home: LiveTab = can.manage ? "takings" : "orders";
  const hrefFor = (id: LiveTab) => {
    const next = new URLSearchParams(params.toString());
    if (id === home) next.delete("tab");
    else next.set("tab", id);
    next.delete("order");
    const q = next.toString();
    return `/live${q ? `?${q}` : ""}`;
  };
  return (
    <nav className="px-3 py-5">
      <p className="mb-1.5 px-3 text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
        {t.modes.live}
      </p>
      <ul className="grid gap-0.5">
        {liveSections(t, can.manage).map((item) => {
          const active = tab === item.id;
          const Icon = item.icon;
          return (
            <li key={item.id}>
              <Link
                href={hrefFor(item.id)}
                scroll={false}
                onClick={active ? onNavigate : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-sm px-3 text-sm transition-colors",
                  active
                    ? "bg-yellow-soft font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-panel hover:text-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                />
                {item.label}
                <LinkPending />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Phones and tablets: Servizio | Allestimento as the bottom bar, in thumb reach. */
function ModeBar({ mode }: { mode: "live" | "manage" }) {
  const { t } = useI18n();
  const items = [
    {
      id: "live" as const,
      href: "/live",
      label: t.modes.live,
      icon: ConciergeBellIcon,
    },
    {
      id: "manage" as const,
      href: "/manage",
      label: t.modes.manage,
      icon: Settings2Icon,
    },
  ];
  return (
    // A floating pill of frosted glass: the page shows through, the switch stays in thumb reach
    <nav
      aria-label={t.modes.switchLabel}
      className="fixed bottom-[calc(0.875rem+env(safe-area-inset-bottom))] left-1/2 z-30 grid w-max -translate-x-1/2 grid-cols-[1fr_1fr] rounded-full border border-border/70 bg-card/70 p-1 shadow-[0_10px_30px_-10px_rgb(0_0_0/0.35),0_2px_6px_-2px_rgb(0_0_0/0.12)] backdrop-blur-xl backdrop-saturate-150 lg:hidden dark:bg-panel/70"
    >
      {/* The active half slides between the two modes */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-yellow shadow-[0_2px_6px_-2px_rgb(0_0_0/0.3)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          mode === "manage" && "translate-x-full",
        )}
      />
      {items.map((item) => {
        const active = mode === item.id;
        const Icon = item.icon;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={() => {
              document.cookie = `mysagra-mode=${item.id}; path=/; max-age=31536000; samesite=lax`;
            }}
            className={cn(
              "relative flex h-11 items-center justify-center gap-2 rounded-full px-5 font-heading text-sm font-semibold whitespace-nowrap transition-colors duration-200",
              active
                ? "text-ink"
                : "text-muted-foreground active:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({
  name,
  className,
  onClick,
}: {
  name: string;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className={cn(
        "flex min-w-0 items-center gap-2.5 rounded-sm pr-1",
        className,
      )}
      aria-label={name}
    >
      <Image
        src="/logo-amministratore.svg"
        alt=""
        width={30}
        height={25}
        className="shrink-0"
      />
      <span className="max-w-[16rem] truncate font-heading text-base font-bold tracking-tight">
        {name}
      </span>
    </Link>
  );
}

/** Servizio | Allestimento: the panel's one global decision, always in view. */
function ModeSwitch({ mode }: { mode: "live" | "manage" }) {
  const { t } = useI18n();
  const items = [
    { id: "live" as const, href: "/live", label: t.modes.live },
    { id: "manage" as const, href: "/manage", label: t.modes.manage },
  ];

  return (
    <nav
      aria-label={t.modes.switchLabel}
      className="grid grid-cols-2 rounded-full bg-panel p-1"
    >
      {items.map((item) => {
        const active = mode === item.id;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={() => {
              document.cookie = `mysagra-mode=${item.id}; path=/; max-age=31536000; samesite=lax`;
            }}
            className={cn(
              "flex h-8 items-center justify-center gap-2 rounded-full px-3.5 font-heading text-sm font-semibold transition-[background-color,color,box-shadow] duration-200 pointer-coarse:h-9 sm:px-4",
              active
                ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ConnectionBanner() {
  const { t } = useI18n();
  const status = useLiveStatus();
  if (status !== "lost") return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-danger-soft px-4 py-2 text-sm font-medium text-danger"
    >
      <WifiOffIcon className="size-4" />
      {t.shell.connectionLost}
    </div>
  );
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { user } = useSagra();
  const items = navFor(user.role);
  const groups = [
    { id: "activity", label: t.nav.groupActivity },
    { id: "prepare", label: t.nav.groupPrepare },
    { id: "configure", label: t.nav.groupConfigure },
  ] as const;

  return (
    <nav className="flex flex-col gap-6 px-3 py-5">
      {groups.map((g) => {
        const list = items.filter((i) => i.group === g.id);
        if (list.length === 0) return null;
        return (
          <div key={g.id}>
            <p className="mb-1.5 px-3 text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
              {g.label}
            </p>
            <ul className="grid gap-0.5">
              {list.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={active ? onNavigate : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-10 items-center gap-3 rounded-sm px-3 text-sm transition-colors pointer-coarse:h-11",
                        active
                          ? "bg-yellow-soft font-semibold text-foreground"
                          : "text-muted-foreground hover:bg-panel hover:text-foreground",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          active ? "text-foreground" : "text-muted-foreground",
                        )}
                      />
                      {item.label(t)}
                      <LinkPending />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
