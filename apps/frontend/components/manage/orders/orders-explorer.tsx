"use client";

import { useEffect, useEffectEvent, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon, LoaderIcon, ReceiptTextIcon, SearchIcon } from "lucide-react";
import { NativeSelect } from "@/components/common/field";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { OrderSheet } from "@/components/live/order-sheet";
import { OrderStatusBadge } from "@/components/live/order-status";
import { OrderRow, tableLabel } from "@/components/live/order-row";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Category, Order, OrderStatus } from "@/lib/types";
import { ActiveFilters, AdvancedFiltersButton } from "./advanced-filters";
import { cn } from "@/lib/utils";

export interface OrdersQuery {
  q: string;
  status: OrderStatus[];
  period: "tonight" | "yesterday" | "week" | "all" | "custom";
  from: string;
  to: string;
  category: string[];
  food: string[];
  discounted: boolean;
  code: string;
  ticket: string;
  sort: "createdAt" | "confirmedAt" | "completedAt";
  page: number;
}

const QUICK_PERIODS = ["tonight", "yesterday", "week", "all"] as const;
/** Phones are for the night in progress: long periods stay on wider screens (or when already chosen). */
const WIDE_ONLY_PERIODS: readonly string[] = ["week", "all"];

export function OrdersExplorer({
  query,
  orders,
  pagination,
  categories,
}: {
  query: OrdersQuery;
  orders: Order[];
  pagination: { currentPage: number; totalPages: number; totalItems: number };
  categories: Category[];
}) {
  const { t } = useI18n();
  const o = t.orders;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [search, setSearch] = useState(query.q);
  const orderId = params.get("order");

  /** Writes the changed keys in the URL; any filter change goes back to page 1. */
  const update = (patch: Partial<Record<keyof OrdersQuery | "order", string | string[] | null>>, keepPage = false) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "" || (Array.isArray(v) && v.length === 0)) next.delete(k);
      else next.set(k, Array.isArray(v) ? v.join(",") : v);
    }
    if (!keepPage && !("page" in patch)) next.delete("page");
    const qs = next.toString();
    start(() => router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false }));
  };
  const applySearch = useEffectEvent((q: string) => update({ q: q || null }));

  // Search as you type, a moment after the last key
  useEffect(() => {
    if (search.trim() === query.q) return;
    const id = setTimeout(() => applySearch(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search, query.q]);

  return (
    <PageBody>
      <PageHeader title={o.title} description={o.subtitle} />

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-3">
        <div className="flex gap-2">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">{o.search}</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={o.search}
              className="h-12 w-full rounded-full border border-input bg-card pr-12 pl-12 text-base outline-none placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            {pending && <LoaderIcon className="absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
          </label>
          <AdvancedFiltersButton query={query} categories={categories} onApply={(patch) => update(patch)} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label={o.period} className="inline-flex max-w-full overflow-x-auto rounded-sm bg-panel p-0.5">
            {QUICK_PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={query.period === p}
                onClick={() => update({ period: p === "tonight" ? null : p, from: null, to: null })}
                className={cn(
                  "flex h-9 shrink-0 items-center rounded-[6px] px-3.5 text-sm font-semibold whitespace-nowrap transition-colors pointer-coarse:h-10",
                  query.period === p ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong" : "text-muted-foreground hover:text-foreground",
                  WIDE_ONLY_PERIODS.includes(p) && query.period !== p && "max-sm:hidden"
                )}
              >
                {o.periods[p]}
              </button>
            ))}
          </nav>
          {/* The order of the list sits with the list, on every screen: phones give it its own line */}
          <div className="ml-auto w-60 max-sm:ml-0 max-sm:w-full">
            <NativeSelect aria-label={o.sort} value={query.sort} onChange={(e) => update({ sort: e.target.value === "createdAt" ? null : e.target.value })}>
              {(["createdAt", "confirmedAt", "completedAt"] as const).map((s) => (
                <option key={s} value={s}>
                  {o.sort}: {o.sorts[s].toLowerCase()}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <ActiveFilters query={query} categories={categories} onUpdate={(patch) => update(patch)} quickPeriods />
      </div>

      <section className={cn("mt-4 overflow-hidden rounded-lg border border-border bg-card transition-opacity", pending && "opacity-60")}>
        <header className="flex items-center border-b border-border px-4 py-3 text-sm text-muted-foreground sm:px-5">
          <span className="font-semibold text-foreground tabular">{pagination.totalItems === 1 ? o.resultsOne : fill(o.results, { n: pagination.totalItems })}</span>
        </header>
        {orders.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="mb-4 grid size-12 place-items-center rounded-md bg-yellow-soft">
              <ReceiptTextIcon className="size-5" />
            </span>
            <p className="font-heading text-lg font-bold">{o.none}</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">{o.noneHint}</p>
          </div>
        ) : (
          <OrdersTable orders={orders} onOpen={(id) => update({ order: id }, true)} />
        )}
        {pagination.totalPages > 1 && (
          <footer className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5 sm:px-5">
            {/* Phones: arrows only, the page count stays on one line */}
            <Button variant="ghost" size="sm" disabled={query.page <= 1} onClick={() => update({ page: String(query.page - 1) })} className="max-sm:size-10 max-sm:px-0">
              <ChevronLeftIcon />
              <span className="max-sm:sr-only">{o.prev}</span>
            </Button>
            <span className="text-sm text-muted-foreground tabular">{fill(o.pageOf, { page: query.page, total: pagination.totalPages })}</span>
            <Button variant="ghost" size="sm" disabled={query.page >= pagination.totalPages} onClick={() => update({ page: String(query.page + 1) })} className="max-sm:size-10 max-sm:px-0">
              <span className="max-sm:sr-only">{o.next}</span>
              <ChevronRightIcon />
            </Button>
          </footer>
        )}
      </section>

      <OrderSheet orderId={orderId} onClose={() => update({ order: null }, true)} />
    </PageBody>
  );
}

function OrdersTable({ orders, onOpen }: { orders: Order[]; onOpen: (id: string) => void }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const { settings } = useSagra();
  const { locale } = useI18n();
  const o = t.orders;
  const day = new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", { timeZone: settings.general.timezone, day: "numeric", month: "short" });
  return (
    <>
      {/* Phones: one line per order */}
      <ul className="md:hidden">
        {orders.map((order) => (
          <li key={order.id} className="border-b border-border last:border-b-0">
            <OrderRow
              order={order}
              onOpen={() => onOpen(order.id)}
              meta={[`${day.format(new Date(order.createdAt))} ${fmt.time(order.createdAt)}`, tableLabel(order.table, t.live.table)].filter(Boolean).join(" · ")}
              className="px-4 py-3"
            />
          </li>
        ))}
      </ul>
      {/* Tablet and desktop: table */}
      <table className="hidden w-full table-fixed text-sm md:table">
        {/* Fixed column widths (set on the header row): every page of results lines up the same way */}
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="w-24 px-5 py-2.5 font-medium">{o.code}</th>
            <th className="w-36 px-3 py-2.5 font-medium">{o.time}</th>
            <th className="px-3 py-2.5 font-medium">{o.customer}</th>
            <th className="w-24 px-3 py-2.5 font-medium">{o.table}</th>
            <th className="hidden w-28 px-3 py-2.5 font-medium lg:table-cell">{o.payment}</th>
            <th className="w-44 px-3 py-2.5 font-medium">{o.status}</th>
            <th className="w-32 px-5 py-2.5 text-right font-medium">{o.total}</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr
              key={order.id}
              tabIndex={0}
              onClick={() => onOpen(order.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(order.id))}
              className="cursor-pointer border-b border-border transition-colors last:border-b-0 hover:bg-panel focus-visible:bg-yellow-soft focus-visible:outline-none"
            >
              <td className="px-5 py-3 font-heading text-base font-bold tracking-wide tabular">{order.displayCode}</td>
              <td className="px-3 py-3 whitespace-nowrap text-muted-foreground tabular">
                {day.format(new Date(order.createdAt))} · {fmt.time(order.createdAt)}
              </td>
              <td className="truncate px-3 py-3">{order.customer || "—"}</td>
              <td className="truncate px-3 py-3">{order.table || "—"}</td>
              <td className="hidden truncate px-3 py-3 text-muted-foreground lg:table-cell">{order.paymentMethod ? t.live.payment[order.paymentMethod] : "—"}</td>
              <td className="px-3 py-3">
                <OrderStatusBadge status={order.status} fixed />
              </td>
              <td className="px-5 py-3 text-right font-semibold whitespace-nowrap tabular">
                {Number(order.discount) > 0 && <span className="block text-xs leading-tight font-normal text-muted-foreground line-through">{fmt.money(order.subTotal)}</span>}
                {fmt.money(order.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
