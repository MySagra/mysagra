"use client";

import { BanIcon, CircleCheckIcon, ClockIcon, PackageCheckIcon, ShoppingBagIcon, SplitIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STATUS_ICON: Record<OrderStatus, React.ComponentType<{ className?: string }>> = {
  PENDING: ClockIcon,
  CONFIRMED: CircleCheckIcon,
  PARTIAL: SplitIcon,
  COMPLETED: PackageCheckIcon,
  PICKED_UP: ShoppingBagIcon,
  CANCELLED: BanIcon,
};

/** One family: brand yellow while it waits, ochre while it is made, green when ready, grey once done. */
export const STATUS_TONE: Record<OrderStatus, string> = {
  PENDING: "bg-yellow-soft text-foreground [&_svg]:text-ochre",
  CONFIRMED: "bg-panel-strong text-foreground [&_svg]:text-muted-foreground",
  PARTIAL: "bg-ochre-soft text-ochre",
  COMPLETED: "bg-success-soft text-success",
  PICKED_UP: "bg-panel text-muted-foreground",
  CANCELLED: "bg-danger-soft text-danger",
};

/**
 * Same height for every state; `fixed` also gives one width, so a column of badges lines up.
 */
export function OrderStatusBadge({ status, fixed, className }: { status: OrderStatus; fixed?: boolean; className?: string }) {
  const { t } = useI18n();
  const Icon = STATUS_ICON[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
        fixed && "w-36",
        STATUS_TONE[status],
        className
      )}
    >
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{t.live.status[status]}</span>
    </span>
  );
}

/** Phones: the state as a coloured icon only, same tones as the badge; the label stays for screen readers and on hover. */
export function OrderStatusIcon({ status, className }: { status: OrderStatus; className?: string }) {
  const { t } = useI18n();
  const Icon = STATUS_ICON[status];
  return (
    <span title={t.live.status[status]} className={cn("relative grid size-7 shrink-0 place-items-center rounded-full", STATUS_TONE[status], className)}>
      <Icon className="size-3.5" />
      <span className="sr-only">{t.live.status[status]}</span>
    </span>
  );
}
