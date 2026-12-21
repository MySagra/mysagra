"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import { STATUS_ICON, STATUS_TONE } from "@/components/live/order-status";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useVisibleArea } from "@/hooks/use-visible-area";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { countFilters } from "@/lib/orders-query";
import type { Category, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { OrdersQuery } from "./orders-explorer";

const STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PARTIAL",
  "COMPLETED",
  "PICKED_UP",
  "CANCELLED",
];
const PERIODS = ["tonight", "yesterday", "week", "all", "custom"] as const;

type Draft = Pick<
  OrdersQuery,
  | "code"
  | "ticket"
  | "status"
  | "period"
  | "from"
  | "to"
  | "category"
  | "food"
  | "discounted"
>;
export type FilterPatch = Partial<
  Record<keyof OrdersQuery, string | string[] | null>
>;

export const CLEAR_FILTERS: FilterPatch = {
  status: null,
  category: null,
  food: null,
  discounted: null,
  period: null,
  from: null,
  to: null,
  code: null,
  ticket: null,
};

export function AdvancedFiltersButton({
  query,
  categories,
  onApply,
  size = "md",
  period = true,
}: {
  query: OrdersQuery;
  categories: Category[];
  onApply: (patch: FilterPatch) => void;
  /** sm: a round icon button for a card header, as tall as the controls beside it. */
  size?: "sm" | "md" | "lg";
  /** Servizio is always tonight: there the period is left out. */
  period?: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const count = countFilters(query);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={
          count
            ? `${t.orders.filtersButton} (${count})`
            : t.orders.filtersButton
        }
        className={cn(
          // Phones: icon only, a perfect circle; from sm the label joins it
          "relative flex shrink-0 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition-colors",
          size === "lg"
            ? "h-14 min-w-14 px-3 sm:px-5"
            : size === "sm"
              ? "size-9 pointer-coarse:size-10"
              : "h-12 min-w-12 px-3 sm:px-4",
          count
            ? "border-foreground bg-yellow-soft"
            : "border-input bg-card hover:bg-panel",
        )}
      >
        <SlidersHorizontalIcon className="size-4" />
        {size !== "sm" && (
          <span className="hidden sm:inline">{t.orders.filtersButton}</span>
        )}
        {/* The count sits on the corner, so the button never changes size */}
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1 text-2xs text-background ring-2 ring-background tabular"
          >
            {count}
          </span>
        )}
      </button>
      {open && (
        <FiltersDialog
          query={query}
          categories={categories}
          onClose={() => setOpen(false)}
          onApply={onApply}
          period={period}
        />
      )}
    </>
  );
}

function FiltersDialog({
  query,
  categories,
  onClose,
  onApply,
  period,
}: {
  query: OrdersQuery;
  categories: Category[];
  onClose: () => void;
  onApply: (patch: FilterPatch) => void;
  period: boolean;
}) {
  const { t } = useI18n();
  const o = t.orders;
  // On a phone the dialog fits above the keyboard, so the form scrolls and not the page behind
  const visible = useVisibleArea(true);
  const [d, setD] = useState<Draft>({
    code: query.code,
    ticket: query.ticket,
    status: query.status,
    period: query.period,
    from: query.from,
    to: query.to,
    category: query.category,
    food: query.food,
    discounted: query.discounted,
  });
  const set = (patch: Partial<Draft>) =>
    setD((prev) => ({ ...prev, ...patch }));
  const toggle = <T,>(list: T[], v: T) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  const codeBad = d.code !== "" && !/^[A-Za-z0-9]{3,5}$/.test(d.code);

  const apply = () => {
    onApply({
      code: d.code || null,
      ticket: d.ticket || null,
      status: d.status,
      ...(period && {
        period: d.period === "tonight" ? null : d.period,
        from: d.period === "custom" ? d.from || null : null,
        to: d.period === "custom" ? d.to || null : null,
      }),
      category: d.category,
      food: d.food,
      discounted: d.discounted ? "1" : null,
    });
    onClose();
  };
  const reset = () =>
    setD({
      code: "",
      ticket: "",
      status: [],
      period: "tonight",
      from: "",
      to: "",
      category: [],
      food: [],
      discounted: false,
    });

  const foodName = new Map(
    categories.flatMap((c) =>
      (c.foods ?? []).map((f) => [f.id, f.name] as const),
    ),
  );
  const catName = new Map(categories.map((c) => [c.id, c.name] as const));

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      {/* Pinned from the top, not centred: picking dishes grows it downwards and nothing above moves */}
      <DialogContent
        style={visible}
        className="top-[7.5svh] flex max-h-[85svh] translate-y-0 flex-col gap-0 overflow-hidden p-0 max-sm:top-[calc(var(--visible-top,0px)+0.75rem)] max-sm:max-h-[calc(var(--visible-height,100dvh)-1.5rem)] sm:max-w-lg"
      >
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle>{o.advanced}</DialogTitle>
          <DialogDescription>
            {period ? o.advancedHint : o.advancedHintTonight}
          </DialogDescription>
        </DialogHeader>

        <form
          id="orders-filters"
          className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!codeBad) apply();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label={o.code}>
              <Input
                value={d.code}
                onChange={(e) =>
                  set({
                    code: e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, "")
                      .slice(0, 5),
                  })
                }
                placeholder={o.codePlaceholder}
                aria-invalid={codeBad || undefined}
                className="font-heading font-bold tracking-wider tabular"
                autoFocus
              />
              {codeBad && (
                <p className="mt-1 text-xs text-danger">{o.codeHint}</p>
              )}
            </Field>
            <Field label={o.ticket}>
              <Input
                inputMode="numeric"
                value={d.ticket}
                onChange={(e) =>
                  set({ ticket: e.target.value.replace(/\D/g, "").slice(0, 6) })
                }
                placeholder={o.ticketPlaceholder}
                className="tabular"
              />
            </Field>
          </div>

          <Field label={o.status}>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {STATUSES.map((s) => {
                const Icon = STATUS_ICON[s];
                const on = d.status.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ status: toggle(d.status, s) })}
                    className={cn(
                      "flex h-9 items-center gap-1.5 rounded-md border px-2 text-sm font-semibold transition-colors",
                      on
                        ? cn("border-foreground", STATUS_TONE[s])
                        : "border-input text-muted-foreground hover:bg-panel hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="truncate">{t.live.status[s]}</span>
                  </button>
                );
              })}
            </div>
          </Field>

          {period && (
            <Field label={o.period}>
              <div className="flex rounded-sm bg-panel p-0.5">
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={d.period === p}
                    onClick={() => set({ period: p })}
                    className={cn(
                      "h-8 min-w-0 flex-1 truncate rounded-[6px] px-1.5 text-xs font-semibold transition-colors sm:text-sm",
                      d.period === p
                        ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
                        : "text-muted-foreground hover:text-foreground",
                      // Phones are for the night in progress: long periods only on wider screens
                      (p === "week" || p === "all") &&
                        d.period !== p &&
                        "max-sm:hidden",
                    )}
                  >
                    {o.periodsShort[p]}
                  </button>
                ))}
              </div>
              {d.period === "custom" && (
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <label className="grid gap-1 text-xs font-semibold">
                    {o.from}
                    <Input
                      type="date"
                      value={d.from}
                      onChange={(e) => set({ from: e.target.value })}
                      className="tabular"
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-semibold">
                    {o.to}
                    <Input
                      type="date"
                      value={d.to}
                      onChange={(e) => set({ to: e.target.value })}
                      className="tabular"
                    />
                  </label>
                </div>
              )}
            </Field>
          )}

          <Field
            label={o.dishes}
            aside={
              d.category.length + d.food.length > 0
                ? fill(o.selected, { n: d.category.length + d.food.length })
                : undefined
            }
          >
            {/* The search first, what is picked below it: the field never moves as chips are added */}
            <DishSearch
              categories={categories}
              selectedCategories={d.category}
              selectedFoods={d.food}
              onCategory={(id) => set({ category: toggle(d.category, id) })}
              onFood={(id) => set({ food: toggle(d.food, id) })}
            />
            {d.category.length + d.food.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {d.category.map((id) => (
                  <Chip
                    key={id}
                    onRemove={() =>
                      set({ category: d.category.filter((x) => x !== id) })
                    }
                  >
                    {catName.get(id) ?? id}
                  </Chip>
                ))}
                {d.food.map((id) => (
                  <Chip
                    key={id}
                    onRemove={() =>
                      set({ food: d.food.filter((x) => x !== id) })
                    }
                  >
                    {foodName.get(id) ?? id}
                  </Chip>
                ))}
              </div>
            )}
          </Field>

          <Field label={o.discounted}>
            <label className="flex h-10 cursor-pointer items-center justify-between gap-3 rounded-md border border-input px-3">
              <span className="truncate text-sm font-medium">
                {o.onlyDiscounted}
              </span>
              <Switch
                checked={d.discounted}
                onCheckedChange={(v) => set({ discounted: v })}
              />
            </label>
          </Field>
        </form>

        <footer className="flex items-center gap-2 border-t border-border px-5 py-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={reset}
            className="mr-auto"
          >
            <RotateCcwIcon />
            {o.reset}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="orders-filters" disabled={codeBad}>
            <SearchIcon />
            {o.searchButton}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-semibold">
        {label}
        {aside && (
          <span className="text-xs font-normal text-muted-foreground">
            {aside}
          </span>
        )}
      </p>
      {children}
    </div>
  );
}

export function Chip({
  children,
  onRemove,
}: {
  children: React.ReactNode;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  return (
    <span className="inline-flex h-8 max-w-full items-center gap-1 rounded-full bg-yellow-soft pr-1 pl-3 text-sm font-semibold">
      <span className="truncate">{children}</span>
      <button
        type="button"
        onClick={onRemove}
        className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-yellow"
        aria-label={t.common.remove}
      >
        <XIcon className="size-3.5" />
      </button>
    </span>
  );
}

/** The filters in use, each removable, plus "clear all". Renders nothing when none is set. */
export function ActiveFilters({
  query,
  categories,
  onUpdate,
  quickPeriods = false,
  className,
}: {
  query: OrdersQuery;
  categories: Category[];
  onUpdate: (patch: FilterPatch) => void;
  /** The page already shows the preset periods as tabs: only a custom range needs a chip. */
  quickPeriods?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const o = t.orders;
  const foodName = new Map(
    categories.flatMap((c) =>
      (c.foods ?? []).map((f) => [f.id, f.name] as const),
    ),
  );
  const catName = new Map(categories.map((c) => [c.id, c.name] as const));
  const chips: { key: string; label: string; patch: FilterPatch }[] = [
    ...(query.period !== "tonight" &&
    (!quickPeriods || query.period === "custom")
      ? [
          {
            key: "period",
            label:
              query.period === "custom"
                ? `${query.from || "…"} → ${query.to || "…"}`
                : o.periodsShort[query.period],
            patch: { period: null, from: null, to: null },
          },
        ]
      : []),
    ...(query.code
      ? [
          {
            key: "code",
            label: fill(o.chipCode, { v: query.code }),
            patch: { code: null },
          },
        ]
      : []),
    ...(query.ticket
      ? [
          {
            key: "ticket",
            label: fill(o.chipTicket, { v: query.ticket }),
            patch: { ticket: null },
          },
        ]
      : []),
    ...query.status.map((st) => ({
      key: `s-${st}`,
      label: t.live.status[st],
      patch: { status: query.status.filter((x) => x !== st) },
    })),
    ...query.category.map((id) => ({
      key: `c-${id}`,
      label: catName.get(id) ?? id,
      patch: { category: query.category.filter((x) => x !== id) },
    })),
    ...query.food.map((id) => ({
      key: `f-${id}`,
      label: foodName.get(id) ?? id,
      patch: { food: query.food.filter((x) => x !== id) },
    })),
    ...(query.discounted
      ? [{ key: "disc", label: o.discounted, patch: { discounted: null } }]
      : []),
  ];
  if (chips.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {chips.map((c) => (
        <Chip key={c.key} onRemove={() => onUpdate(c.patch)}>
          {c.label}
        </Chip>
      ))}
      <Button variant="ghost" size="sm" onClick={() => onUpdate(CLEAR_FILTERS)}>
        <XIcon />
        {o.clear}
      </Button>
    </div>
  );
}

const SUGGESTIONS = 8;

function DishSearch({
  categories,
  selectedCategories,
  selectedFoods,
  onCategory,
  onFood,
}: {
  categories: Category[];
  selectedCategories: string[];
  selectedFoods: string[];
  onCategory: (id: string) => void;
  onFood: (id: string) => void;
}) {
  const { t } = useI18n();
  const o = t.orders;
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();

  const matches = query
    ? [
        ...categories
          .filter((c) => c.name.toLowerCase().includes(query))
          .map((c) => ({ kind: "cat" as const, id: c.id, name: c.name })),
        ...categories.flatMap((c) =>
          (c.foods ?? [])
            .filter(
              (f) =>
                f.name.toLowerCase().includes(query) ||
                c.name.toLowerCase().includes(query),
            )
            .map((f) => ({
              kind: "food" as const,
              id: f.id,
              name: f.name,
              in: c.name,
            })),
        ),
      ]
    : [];
  // What is picked lives in the chips above: suggestions offer only what can still be added
  const results = matches
    .filter((r) =>
      r.kind === "cat"
        ? !selectedCategories.includes(r.id)
        : !selectedFoods.includes(r.id),
    )
    .slice(0, SUGGESTIONS);

  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  // Esc or a click outside hides the list until the next keystroke
  const [dismissed, setDismissed] = useState(false);
  const field = useRef<HTMLLabelElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const touch = useCoarsePointer();
  const open = focused && !!query && !dismissed;
  const at = Math.min(active, Math.max(results.length - 1, 0));
  // A pick lands in the chips above, so the search empties and closes: an open list would look
  // like nothing happened. On a phone the keyboard goes too, to show the chip.
  const pick = (r: (typeof results)[number]) => {
    if (r.kind === "cat") onCategory(r.id);
    else onFood(r.id);
    setQ("");
    setActive(0);
    if (touch) input.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(Math.min(at + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(Math.max(at - 1, 0));
    } else if (e.key === "Enter") {
      // Enter adds the highlighted one, never submits the filters
      e.preventDefault();
      if (results[at]) pick(results[at]);
    }
  };

  const list =
    results.length === 0 ? (
      <p className="px-2.5 py-2 text-sm text-muted-foreground">
        {matches.length ? o.dishesAllPicked : t.palette.noResults}
      </p>
    ) : (
      <ul id="dish-search-list" role="listbox" aria-label={o.dishes}>
        {results.map((r, i) => (
          <li
            key={`${r.kind}-${r.id}`}
            id={`dish-option-${i}`}
            role="option"
            aria-selected={i === at}
            onMouseEnter={() => setActive(i)}
            onClick={() => pick(r)}
            className={cn(
              "flex h-9 cursor-pointer items-center gap-2 rounded-sm px-2.5 text-sm pointer-coarse:h-11",
              i === at && "bg-yellow-soft",
            )}
          >
            <PlusIcon className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {r.kind === "food" ? r.in : o.dishesCategory}
            </span>
          </li>
        ))}
      </ul>
    );

  const searchField = (
    <label ref={field} className="relative block">
      <span className="sr-only">{o.dishesSearch}</span>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={input}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls="dish-search-list"
        aria-activedescendant={open && results.length ? `dish-option-${at}` : undefined}
        autoComplete="off"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
          setDismissed(false);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
        placeholder={o.dishesSearch}
        className="rounded-full pl-10"
      />
    </label>
  );

  // On a phone a floating list sits outside the dialog's scroll and partly under the keyboard,
  // so a drag moves the page behind. There the list goes inline and scrolls with the form.
  if (touch)
    return (
      <div>
        {searchField}
        {open && (
          <div
            className="mt-1.5 rounded-lg border border-border bg-popover p-1.5 shadow-lifted"
            // Tapping an option must not blur the field before the tap lands
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
          >
            {list}
          </div>
        )}
      </div>
    );

  // The suggestions float under the field, like a select: the dialog keeps its height while typing
  return (
    <Popover open={open} onOpenChange={(v) => !v && setDismissed(true)}>
      <PopoverAnchor asChild>{searchField}</PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) gap-0 p-1.5"
        // Focus stays in the field: the list is driven by typing and arrows
        onOpenAutoFocus={(e) => e.preventDefault()}
        // Clicking back in the field is not "outside"
        onInteractOutside={(e) => {
          if (field.current?.contains(e.target as Node)) e.preventDefault();
        }}
        onCloseAutoFocus={(e) => e.preventDefault()}
        // A click on an option must not blur the field and close the list
        onMouseDown={(e) => e.preventDefault()}
      >
        {list}
      </PopoverContent>
    </Popover>
  );
}

/** True on touch screens, where there is no hover and the keyboard covers half the page. */
function useCoarsePointer() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(pointer: coarse)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}
