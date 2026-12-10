"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, CircleSlashIcon, SearchIcon } from "lucide-react";
import { OrderRow } from "@/components/live/order-row";
import { PageBody } from "@/components/common/page-header";
import { RevenueBars } from "@/components/manage/reports/revenue-bars";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { ReportSummary } from "@/lib/report-summary";
import type { Order } from "@/lib/types";
import { cn } from "@/lib/utils";

export function Dashboard({
  since,
  summary,
  lastNightRevenue,
  buckets,
  ordersCount,
  inProgress,
  latest,
}: {
  since: string;
  summary: ReportSummary | null;
  lastNightRevenue: number | null;
  buckets: { at: string; revenue: number; orders: number }[];
  ordersCount: number;
  inProgress: number;
  latest: Order[];
}) {
  const { t } = useI18n();
  const d = t.dashboard;
  const fmt = useFormat();
  const { sagraName, settings, can } = useSagra();
  const router = useRouter();

  const showChart = !!summary && buckets.length > 1;
  const showDishes = !!summary && summary.foods.length > 0;

  let delta: string | null = null;
  if (summary && lastNightRevenue !== null) {
    if (lastNightRevenue === 0) delta = d.noYesterday;
    else {
      const pct = Math.round(((summary.revenue - lastNightRevenue) / lastNightRevenue) * 100);
      delta = pct === 0 ? d.sameAsYesterday : fill(d.vsYesterday, { delta: `${pct > 0 ? "+" : ""}${pct}%` });
    }
  }

  return (
    <PageBody>
      <header>
        <h1 className="text-2xl sm:text-3xl">{sagraName}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{fill(d.tonight, { time: fmt.time(since) })}</p>
      </header>

      <section aria-label={d.title} className={cn("mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border", summary && "lg:grid-cols-4")}>
        {summary ? (
          <Stat label={d.revenue} value={fmt.money(summary.revenue)} note={delta} big />
        ) : (
          <Stat label={d.orders} value={String(ordersCount)} big />
        )}
        {summary && <Stat label={d.orders} value={String(summary.orders)} />}
        {summary && <Stat label={d.average} value={summary.orders ? fmt.money(summary.revenue / summary.orders) : "—"} />}
        <Stat label={d.inProgress} value={String(inProgress)} note={d.inProgressHint} />
      </section>

      {/* Phones: the night at a glance and the two things done on the move */}
      <nav aria-label={d.quickActions} className="mt-3 grid grid-cols-2 gap-3 sm:hidden">
        <Link href="/live?tab=soldout" className="flex h-12 items-center justify-center gap-2 rounded-md border border-border bg-card text-sm font-semibold active:bg-panel">
          <CircleSlashIcon className="size-4" />
          {d.quickSoldOut}
        </Link>
        <Link href="/live?tab=orders" className="flex h-12 items-center justify-center gap-2 rounded-md border border-border bg-card text-sm font-semibold active:bg-panel">
          <SearchIcon className="size-4" />
          {d.quickFind}
        </Link>
      </nav>

      {/* Chart and top dishes share one row and one height; the latest orders get the full width below. Phones skip both. */}
      {(showChart || showDishes) && (
        <div className={cn("mt-5 grid gap-5 max-sm:hidden", showChart && showDishes && "lg:grid-cols-[minmax(0,1fr)_22rem]")}>
          {showChart && <RevenueBars buckets={buckets} perDay={false} tz={settings.general.timezone} />}
          {showDishes && (
            <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
              <header className="border-b border-border px-5 py-3.5">
                <h2 className="text-lg">{d.topDishes}</h2>
              </header>
              <ol className="flex-1">
                {summary.foods.slice(0, 6).map((f, idx) => (
                  <li key={f.id} className="flex items-center gap-3 border-b border-border px-5 py-2.5 text-sm last:border-b-0">
                    <span className="w-5 shrink-0 text-xs font-semibold text-muted-foreground tabular">{idx + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                    <span className="w-10 shrink-0 text-right font-semibold tabular">{f.quantity}</span>
                  </li>
                ))}
              </ol>
              {can.edit && (
                <div className="border-t border-border p-1.5">
                  <Button asChild variant="ghost" size="sm" className="w-full">
                    <Link href="/manage/reports">
                      {d.fullReport}
                      <ArrowRightIcon />
                    </Link>
                  </Button>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <section className="mt-5 overflow-hidden rounded-lg border border-border bg-card">
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <h2 className="text-lg">{d.latest}</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/manage/orders">
              {d.allOrders}
              <ArrowRightIcon />
            </Link>
          </Button>
        </header>
        {latest.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted-foreground">{d.noSales}</p>
        ) : (
          <ul>
            {latest.map((o) => (
              <li key={o.id} className="border-b border-border last:border-b-0">
                <OrderRow order={o} onOpen={() => router.push(`/manage/orders?order=${o.id}`)} className="px-4 py-3 sm:px-5" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageBody>
  );
}

function Stat({ label, value, note, big }: { label: string; value: string; note?: string | null; big?: boolean }) {
  return (
    <div className="@container min-w-0 bg-card p-4 sm:p-5">
      <p className="truncate text-sm text-muted-foreground">{label}</p>
      {/* The figure shrinks with its tile instead of being cut: a total is never shown as "1.234,5…" */}
      <p
        className={cn(
          "mt-1 font-heading leading-tight font-bold whitespace-nowrap tabular",
          big ? "text-[clamp(1.25rem,14cqi,2.25rem)]" : "text-[clamp(1.25rem,13cqi,1.875rem)]"
        )}
      >
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-muted-foreground max-sm:hidden">{note}</p>}
    </div>
  );
}
