"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Command } from "cmdk";
import { LoaderIcon, SearchIcon, XIcon } from "lucide-react";
import { searchOrders } from "@/actions/orders";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useVisibleArea } from "@/hooks/use-visible-area";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { serviceDayStart } from "@/lib/service-day";
import type { Order } from "@/lib/types";
import { OrderStatusBadge } from "./order-status";

/**
 * Servizio's search: a customer at the counter, an order to find. The same overlay as the general
 * search of Allestimento, but it looks only through tonight's orders.
 */
export function OrderFinder({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (id: string) => void;
}) {
  const { t } = useI18n();
  const fmt = useFormat();
  const { settings, can } = useSagra();
  const tz = settings.general.timezone;
  const l = t.live;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Order[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  // On a phone the overlay fits above the keyboard, so its list scrolls and not the page
  const visible = useVisibleArea(open);

  const changeQuery = (value: string) => {
    setQuery(value);
    seq.current++;
    if (!value.trim()) {
      setResults(null);
      setLoading(false);
    } else setLoading(true);
  };

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const id = seq.current;
    const timer = setTimeout(async () => {
      // Tonight starts at 07:00 in the sagra's time zone, worked out at each search
      const r = await searchOrders(q, serviceDayStart(tz).toISOString());
      if (id !== seq.current) return;
      setLoading(false);
      setFailed(!r.ok);
      setResults(r.ok ? r.data.data : []);
    }, 200);
    return () => clearTimeout(timer);
  }, [query, tz]);

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) changeQuery("");
  };

  const pick = (id: string) => {
    close(false);
    onPick(id);
  };

  const q = query.trim();
  const message = !q
    ? l.searchStart
    : loading && !results
      ? l.searching
      : failed
        ? l.searchFailed
        : fill(l.searchEmpty, { q });

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        showCloseButton={false}
        style={visible}
        className="top-[14%] flex max-w-[calc(100%-1.5rem)] translate-y-0 flex-col gap-0 overflow-hidden p-0 max-sm:top-[calc(var(--visible-top,0px)+0.75rem)] max-sm:max-h-[calc(var(--visible-height,100dvh)-1.5rem)] sm:max-w-xl"
      >
        <DialogTitle className="sr-only">{l.searchLabel}</DialogTitle>
        <Command shouldFilter={false} className="flex min-h-0 flex-col" loop>
          <div className="flex items-center gap-3 border-b border-border px-4">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
            <Command.Input
              value={query}
              onValueChange={changeQuery}
              placeholder={l.searchPlaceholder}
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            {loading && (
              <LoaderIcon className="size-4 shrink-0 animate-spin text-muted-foreground" />
            )}
            <Kbd className="pointer-coarse:hidden">Esc</Kbd>
            {/* No Esc key on a phone: a button closes it instead */}
            <button
              type="button"
              onClick={() => close(false)}
              aria-label={t.common.close}
              className="-mr-2 hidden size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-panel hover:text-foreground pointer-coarse:inline-flex"
            >
              <XIcon className="size-5" />
            </button>
          </div>
          <Command.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:max-h-[min(60vh,28rem)]">
            <Command.Empty
              role={failed ? "alert" : undefined}
              className={
                failed
                  ? "px-3 py-8 text-center text-sm text-danger"
                  : "px-3 py-8 text-center text-sm text-muted-foreground"
              }
            >
              {message}
            </Command.Empty>
            {q &&
              results?.map((o) => (
                <Command.Item
                  key={o.id}
                  value={o.id}
                  onSelect={() => pick(o.id)}
                  className="flex min-h-14 cursor-pointer items-center gap-3 rounded-sm px-3 py-2 data-[selected=true]:bg-yellow-soft"
                >
                  <span className="w-14 shrink-0 font-heading text-lg font-bold tracking-wide tabular">
                    {o.displayCode}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {o.customer || l.noCustomer}
                    </span>
                    <span className="block text-xs text-muted-foreground tabular">
                      {[fmt.time(o.createdAt), o.table && fill(l.table, { t: o.table })]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <OrderStatusBadge status={o.status} fixed className="max-sm:hidden" />
                  <span className="w-20 shrink-0 text-right text-sm font-semibold tabular">
                    {fmt.money(o.total)}
                  </span>
                </Command.Item>
              ))}
          </Command.List>
          <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
            <span className="max-sm:hidden">{l.searchHint}</span>
            {can.manage && (
              <Link
                href={`/manage/orders?period=all${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                onClick={() => close(false)}
                className="font-semibold text-foreground underline decoration-yellow decoration-2 underline-offset-4 max-sm:ml-auto"
              >
                {t.orders.advanced}
              </Link>
            )}
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
