"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReportSummary } from "@/lib/report-summary";
import type { CashRegister, Category, Order, Printer } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSagra } from "@/components/shell/sagra-context";
import { countFilters } from "@/lib/orders-query";
import {
  ActiveFilters,
  AdvancedFiltersButton,
  type FilterPatch,
} from "@/components/manage/orders/advanced-filters";
import type { OrdersQuery } from "@/components/manage/orders/orders-explorer";
import { EndOfNight } from "./end-of-night";
import { OrderSheet } from "./order-sheet";
import { PrintersStatus } from "./printers-status";
import { RecentOrders } from "./recent-orders";
import { SoldOutBoard } from "./sold-out-board";
import { Takings } from "./takings";

type Tab = "takings" | "orders" | "soldout";

export function LiveView({
  since,
  query,
  categories,
  orders,
  totalOrders,
  takings,
  registers,
  printers,
}: {
  since: string;
  query: OrdersQuery;
  categories: Category[];
  orders: Order[];
  totalOrders: number;
  takings: ReportSummary | null;
  registers: CashRegister[];
  printers: Printer[] | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // Operators run the night without the takings and the closing: their first panel is Ordini
  const { can } = useSagra();
  const home: Tab = can.manage ? "takings" : "orders";
  const raw = params.get("tab");
  // "more" was the old closure tab: it now lives with the takings
  const tab: Tab = raw === "soldout" || (raw === "orders" && can.manage) ? raw : home;
  const orderId = params.get("order");

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(params.toString());
      if (value === null) next.delete(key);
      else next.set(key, value);
      const q = next.toString();
      router.replace(`${pathname}${q ? `?${q}` : ""}`, { scroll: false });
    },
    [params, pathname, router],
  );

  /** Advanced filters live in the URL, like in Ordini, so the server sends the filtered list. */
  const applyFilters = (patch: FilterPatch) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "" || (Array.isArray(v) && v.length === 0))
        next.delete(k);
      else next.set(k, Array.isArray(v) ? v.join(",") : v);
    }
    next.delete("page");
    const q = next.toString();
    router.replace(`${pathname}${q ? `?${q}` : ""}`, { scroll: false });
  };
  const sortedCategories = [...categories].sort(
    (a, b) => a.position - b.position,
  );
  const filtered = countFilters(query) > 0;

  const openOrder = (id: string) => setParam("order", id);

  // On phones one panel at a time (picked in the side menu); from lg up everything is in view
  const onTab = (id: Tab) => cn(tab !== id && "max-lg:hidden");

  return (
    <>
      {/*
        From lg Servizio is a full-screen console: it fills the window below the top bar, every
        panel scrolls inside itself and "Fine servizio" stays at the bottom. Short windows fall
        back to a minimum height and the page scrolls.
      */}
      <div className="px-4 pt-4 pb-6 sm:px-6 lg:flex lg:h-[calc(100svh-3.5rem)] lg:min-h-[44rem] lg:flex-col lg:py-5">
        <div
          className={cn(
            "grid grid-cols-[minmax(0,1fr)] gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_24rem]",
          )}
        >
          <div className={cn("lg:min-h-0", onTab("soldout"))}>
            <SoldOutBoard categories={categories} className="h-full" />
          </div>

          <div className="flex flex-col gap-5 lg:min-h-0">
            {can.manage && (
              <div className={onTab("takings")}>
                <Takings summary={takings} since={since} />
              </div>
            )}
            <RecentOrders
              orders={orders}
              total={totalOrders}
              filtered={filtered}
              onOpen={openOrder}
              sort={query.sort}
              onSort={(s) =>
                applyFilters({ sort: s === "createdAt" ? null : s })
              }
              filters={
                <AdvancedFiltersButton
                  query={query}
                  categories={sortedCategories}
                  onApply={applyFilters}
                  size="sm"
                  period={false}
                />
              }
              activeFilters={
                <ActiveFilters
                  query={query}
                  categories={sortedCategories}
                  onUpdate={applyFilters}
                  className="px-4 pb-2 sm:px-5"
                />
              }
              className={cn("lg:min-h-0 lg:flex-1", onTab("orders"))}
            />
          </div>
        </div>

        {/* The night's status strip: printers and closing; on wide screens one row, closing as wide as it needs */}
        <div
          className={cn(
            "mt-5 grid gap-5 lg:shrink-0",
            can.manage && "xl:grid-cols-[minmax(0,1fr)_auto]",
            onTab(home),
          )}
        >
          <PrintersStatus printers={printers} />
          {can.manage && <EndOfNight registers={registers} />}
        </div>
      </div>

      <OrderSheet orderId={orderId} onClose={() => setParam("order", null)} />
    </>
  );
}
