"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  ArrowRightIcon,
  CircleSlashIcon,
  FolderIcon,
  SearchIcon,
  UtensilsIcon,
  type LucideIcon,
} from "lucide-react";
import { getMenuIndex } from "@/actions/menu";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useVisibleArea } from "@/hooks/use-visible-area";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { MANAGE_NAV, navFor } from "./nav";
import { useSagra } from "./sagra-context";

type MenuIndex = { id: string; name: string; foods: { id: string; name: string; available: boolean }[] }[];
type Entry = { id: string; label: string; hint?: string; href: string; icon: LucideIcon; keywords?: string };

/** Lowercase without accents, so "pre" finds "Prestò" and "caffe" finds "Caffè". */
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Every word of the query must appear in the label, its hint or its keywords. */
function matches(e: Entry, q: string) {
  if (!q) return true;
  const hay = norm(`${e.label} ${e.hint ?? ""} ${e.keywords ?? ""}`);
  return norm(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { user } = useSagra();
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState<MenuIndex | null>(null);
  const p = t.palette;
  // On a phone the overlay fits above the keyboard, so its list scrolls and not the page
  const visible = useVisibleArea(open);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  // The menu is loaded the first time the search opens, then kept
  useEffect(() => {
    if (!open || menu) return;
    let alive = true;
    getMenuIndex().then((r) => alive && r.ok && setMenu(r.data));
    return () => {
      alive = false;
    };
  }, [open, menu]);

  // Places: sections and what lives inside them, filtered by the role
  const places = useMemo(() => {
    const allowed = new Set(navFor(user.role).map((n) => n.href));
    const iconOf = (href: string) => MANAGE_NAV.find((n) => n.href === href)?.icon ?? ArrowRightIcon;
    const labelOf = (href: string) => MANAGE_NAV.find((n) => n.href === href)?.label(t) ?? "";
    const g = p.goTo;
    const sub: { section: string; label: string; href: string; keywords?: string }[] = [
      { section: "/manage/menu", label: g.newDish, href: "/manage/menu", keywords: "piatto dish food aggiungi add" },
      { section: "/manage/menu", label: g.ingredients, href: "/manage/menu?view=ingredients", keywords: "ingredienti supplementi extra" },
      { section: "/manage/kitchen", label: g.stations, href: "/manage/kitchen", keywords: "cucina griglia bar postazione ritiro station pickup" },
      { section: "/manage/registers", label: g.printers, href: "/manage/registers?tab=printers", keywords: "stampa printer ip comande" },
      { section: "/manage/registers", label: g.cashRegisters, href: "/manage/registers", keywords: "cassa till register" },
      { section: "/manage/kitchen", label: g.displays, href: "/manage/kitchen?tab=displays", keywords: "schermo monitor tv numeri pronti display" },
      { section: "/manage/customer-app", label: g.banners, href: "/manage/customer-app", keywords: "banner evento sponsor vetrina" },
      { section: "/manage/customer-app", label: g.instructions, href: "/manage/customer-app?tab=instructions", keywords: "istruzioni passi pagare" },
      { section: "/manage/customer-app", label: g.hours, href: "/manage/customer-app?tab=hours", keywords: "orari aperta chiusa ordini telefono qr" },
      { section: "/manage/promotions", label: g.newCampaign, href: "/manage/promotions?id=new", keywords: "sconto codici voucher buoni" },
      { section: "/manage/settings", label: g.receiptLogo, href: "/manage/settings", keywords: "logo scontrino ricevuta valuta fuso orario tavoli" },
      { section: "/manage/access", label: g.users, href: "/manage/access", keywords: "utenti ruoli password operatore" },
      { section: "/manage/access", label: g.apiKeys, href: "/manage/access?tab=keys", keywords: "api key chiave token dispositivi" },
    ];
    const entries: Entry[] = [
      { id: "live", label: t.nav.goToLive, href: "/live", icon: ArrowRightIcon, keywords: "serata live stasera" },
      { id: "soldout", label: p.openSoldOut, href: "/live?tab=soldout", icon: CircleSlashIcon, keywords: "esauriti finiti sold out" },
      ...(user.role !== "operator" ? [{ id: "closure", label: g.closure, href: "/live", icon: ArrowRightIcon, keywords: "chiusura incasso fine" }] : []),
      ...navFor(user.role).map((n) => ({ id: n.href, label: n.label(t), href: n.href, icon: n.icon })),
      ...sub
        .filter((s) => allowed.has(s.section))
        .map((s) => ({ id: s.href + s.label, label: s.label, hint: labelOf(s.section), href: s.href, icon: iconOf(s.section), keywords: s.keywords })),
      { id: "account", label: g.account, href: "/manage/account", icon: ArrowRightIcon, keywords: "profilo sessioni" },
      { id: "prefs", label: g.preferences, href: "/manage/account", icon: ArrowRightIcon, keywords: "tema scuro chiaro dark light lingua inglese english" },
      { id: "password", label: g.password, href: "/manage/account", icon: ArrowRightIcon, keywords: "password" },
    ];
    return entries;
  }, [t, p, user.role]);

  const q = query.trim();
  const shownPlaces = places.filter((e) => matches(e, q)).slice(0, q ? 8 : 6);
  const menuEntries: Entry[] =
    q.length >= 2 && menu
      ? [
          ...menu.map((c) => ({ id: `c-${c.id}`, label: c.name, hint: p.category, href: `/manage/menu?cat=${c.id}`, icon: FolderIcon })),
          ...menu.flatMap((c) =>
            c.foods.map((f) => ({ id: `f-${f.id}`, label: f.name, hint: c.name, href: `/manage/menu?cat=${c.id}&food=${f.id}`, icon: UtensilsIcon }))
          ),
        ]
          .filter((e) => matches(e, q))
          .slice(0, 8)
      : [];

  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        style={visible}
        className="top-[14%] flex max-w-[calc(100%-1.5rem)] translate-y-0 flex-col gap-0 overflow-hidden p-0 max-sm:top-[calc(var(--visible-top,0px)+0.75rem)] max-sm:max-h-[calc(var(--visible-height,100dvh)-1.5rem)] sm:max-w-xl"
      >
        <DialogTitle className="sr-only">{t.shell.searchShort}</DialogTitle>
        <Command shouldFilter={false} className="flex min-h-0 flex-col" loop>
          <div className="flex items-center gap-3 border-b border-border px-4">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder={t.shell.searchPlaceholder}
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            <Kbd>Esc</Kbd>
          </div>
          <Command.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:max-h-[min(64vh,30rem)]">
            <Command.Empty className="px-3 py-8 text-center text-sm text-muted-foreground">{p.noResults}</Command.Empty>

            {shownPlaces.length > 0 && (
              <Group heading={p.sections}>
                {shownPlaces.map((e) => (
                  <Row key={e.id} entry={e} onSelect={() => go(e.href)} />
                ))}
              </Group>
            )}

            {menuEntries.length > 0 && (
              <Group heading={p.menu}>
                {menuEntries.map((e) => (
                  <Row key={e.id} entry={e} onSelect={() => go(e.href)} />
                ))}
              </Group>
            )}

            {/* Orders are not listed here: one entry hands the query to the orders page */}
            {q.length >= 2 && (
              <Group heading={p.orders}>
                <Item value="all-orders" onSelect={() => go(`/manage/orders?period=all&q=${encodeURIComponent(q)}`)}>
                  <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{fill(p.searchAllOrders, { q })}</span>
                </Item>
              </Group>
            )}
          </Command.List>
          <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">{p.hint}</p>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function Group({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <Command.Group
      heading={heading}
      className="mb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground"
    >
      {children}
    </Command.Group>
  );
}

function Row({ entry, onSelect }: { entry: Entry; onSelect: () => void }) {
  const Icon = entry.icon;
  return (
    <Item value={entry.id} onSelect={onSelect}>
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 truncate">{entry.label}</span>
      {entry.hint && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{entry.hint}</span>}
    </Item>
  );
}

function Item({ children, value, onSelect }: { children: React.ReactNode; value: string; onSelect: () => void }) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-3 text-sm data-[selected=true]:bg-yellow-soft"
    >
      {children}
    </Command.Item>
  );
}
