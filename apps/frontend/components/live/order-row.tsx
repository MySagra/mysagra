"use client";

import { useFormat } from "@/components/shell/sagra-context";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Order } from "@/lib/types";
import { cn } from "@/lib/utils";
import { OrderStatusBadge, OrderStatusIcon } from "./order-status";

/** "12" reads "Tavolo 12"; a table that already has a name is shown as it is. */
export function tableLabel(table: string | null | undefined, pattern: string) {
  if (!table) return "";
  return /^\d+$/.test(table.trim())
    ? fill(pattern, { t: table.trim() })
    : table;
}

/**
 * One order on one line, the same in Servizio, Panoramica and Ordini.
 * Narrow rows (phones, side columns): code, name, total, state as an icon. Wide rows get the full badge.
 * Decided by the row's own width, not the screen's.
 */
export function OrderRow({
  order,
  onOpen,
  meta,
  className,
}: {
  order: Order;
  onOpen: () => void;
  meta?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const fmt = useFormat();
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "@container relative w-full text-left transition-colors hover:bg-panel",
        className,
      )}
    >
      <span className="flex items-center gap-3">
        <span className="w-12 shrink-0 font-heading text-base font-bold tracking-wide tabular">
          {order.displayCode}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">
            {order.customer || t.live.noCustomer}
          </span>
          <span className="block truncate text-xs text-muted-foreground tabular">
            {meta ??
              [fmt.time(order.createdAt), tableLabel(order.table, t.live.table)]
                .filter(Boolean)
                .join(" · ")}
          </span>
        </span>
        <span className="w-[4.75rem] shrink-0 text-right text-sm font-semibold tabular">
          {fmt.money(order.total)}
        </span>
        <OrderStatusIcon status={order.status} className="@md:hidden" />
        <OrderStatusBadge
          status={order.status}
          fixed
          className="@max-md:hidden"
        />
      </span>
    </button>
  );
}
