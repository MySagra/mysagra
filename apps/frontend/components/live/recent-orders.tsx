"use client";

import { ArrowDownUpIcon } from "lucide-react";
import { NativeSelect } from "@/components/common/field";
import { useI18n } from "@/lib/i18n/client";
import type { Order } from "@/lib/types";
import type { OrdersQuery } from "@/components/manage/orders/orders-explorer";
import { cn } from "@/lib/utils";
import { OrderRow } from "./order-row";

/** Newest orders of the night (or the filtered ones); from lg fills the height it is given and scrolls inside.
 * On phones the page scrolls: a scroll container there would swallow the swipe. */
export function RecentOrders({
  orders,
  total,
  filtered = false,
  onOpen,
  sort,
  onSort,
  filters,
  activeFilters,
  className,
}: {
  orders: Order[];
  total: number;
  filtered?: boolean;
  onOpen: (id: string) => void;
  /** The list's order, picked in its own header. */
  sort?: OrdersQuery["sort"];
  onSort?: (sort: OrdersQuery["sort"]) => void;
  /** The advanced filters button, beside the sort. */
  filters?: React.ReactNode;
  /** The filters in use, as removable chips under the title. */
  activeFilters?: React.ReactNode;
  className?: string;
}) {
  const { t } = useI18n();

  return (
    <section
      aria-labelledby="recent-title"
      className={cn(
        "flex flex-col rounded-lg border border-border bg-card",
        className,
      )}
    >
      <header className="flex items-center gap-2 px-4 pt-4 pb-2 sm:gap-3 sm:px-5">
        <h2
          id="recent-title"
          className="mr-auto flex min-w-0 items-baseline gap-2 text-lg"
        >
          <span className="truncate">
            {filtered ? t.live.filteredTitle : t.live.recentTitle}
          </span>
          {total > 0 && (
            <span className="shrink-0 font-sans text-xs font-medium text-muted-foreground tabular">
              {total}
            </span>
          )}
        </h2>
        {sort && onSort && (
          <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
            <ArrowDownUpIcon aria-hidden className="size-3.5 max-sm:hidden" />
            <NativeSelect
              aria-label={t.orders.sort}
              value={sort}
              onChange={(e) => onSort(e.target.value as OrdersQuery["sort"])}
              className="w-auto rounded-full text-xs text-foreground data-[size=default]:h-9 pointer-coarse:data-[size=default]:h-10"
            >
              {(["createdAt", "confirmedAt", "completedAt"] as const).map(
                (s) => (
                  <option key={s} value={s}>
                    {t.orders.sorts[s]}
                  </option>
                ),
              )}
            </NativeSelect>
          </span>
        )}
        {filters}
      </header>
      {activeFilters}
      {orders.length === 0 ? (
        <p className="px-4 pt-2 pb-6 text-sm text-muted-foreground sm:px-5">
          {filtered ? t.orders.none : t.live.recentEmpty}
        </p>
      ) : (
        <ul className="px-2 pb-2 lg:scroll-inset lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
          {orders.map((o) => (
            <li key={o.id}>
              <OrderRow
                order={o}
                onOpen={() => onOpen(o.id)}
                className="rounded-sm px-2.5 py-2.5 pointer-coarse:py-3"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
