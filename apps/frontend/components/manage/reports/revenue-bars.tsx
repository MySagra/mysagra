"use client";

import { useMemo } from "react";
import { useFormat } from "@/components/shell/sagra-context";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export type Bucket = { at: string; revenue: number; orders: number };

export function RevenueBars({ buckets, perDay, tz, className }: { buckets: Bucket[]; perDay: boolean; tz: string; className?: string }) {
  const { t, locale } = useI18n();
  const fmt = useFormat();
  const merged = useMemo(() => {
    const m = new Map<string, Bucket>();
    for (const b of buckets) {
      const prev = m.get(b.at);
      m.set(b.at, prev ? { at: b.at, revenue: prev.revenue + b.revenue, orders: prev.orders + b.orders } : b);
    }
    return [...m.values()];
  }, [buckets]);
  const max = Math.max(...merged.map((b) => b.revenue), 1);
  const peak = merged.reduce((p, b) => (b.revenue > p.revenue ? b : p), merged[0]);
  const label = new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", perDay ? { timeZone: tz, day: "numeric", month: "short" } : { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  const step = Math.ceil(merged.length / 12);

  return (
    <section className={cn("flex flex-col rounded-lg border border-border bg-card p-5", className)}>
      <h2 className="text-lg">{perDay ? t.reports.byDay : t.reports.byHour}</h2>
      <div className="mt-5 flex min-h-48 flex-1 items-end gap-1 sm:gap-1.5" role="img" aria-label={perDay ? t.reports.byDay : t.reports.byHour}>
        {merged.map((b) => (
          <div key={b.at} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
            <div
              className={cn("min-h-0.5 rounded-t-[4px] transition-colors", b === peak ? "bg-yellow" : "bg-foreground/80 group-hover:bg-foreground")}
              style={{ height: `${(b.revenue / max) * 100}%` }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-sm bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background group-hover:block tabular">
              {label.format(new Date(b.at))} · {fmt.money(b.revenue)} · {b.orders}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1 sm:gap-1.5" aria-hidden>
        {merged.map((b, i) => (
          <span key={b.at} className="min-w-0 flex-1 truncate text-center text-2xs text-muted-foreground tabular">
            {i % step === 0 ? label.format(new Date(b.at)) : ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <tbody>
          {merged.map((b) => (
            <tr key={b.at}>
              <td>{label.format(new Date(b.at))}</td>
              <td>{fmt.money(b.revenue)}</td>
              <td>{b.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
