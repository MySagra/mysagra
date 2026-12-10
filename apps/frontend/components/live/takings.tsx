"use client";

import { useFormat } from "@/components/shell/sagra-context";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { ReportSummary } from "@/lib/report-summary";

/** Tonight's money, glanced at two or three times a night: compact and typographic. */
export function Takings({ summary, since }: { summary: ReportSummary | null; since: string }) {
  const { t } = useI18n();
  const fmt = useFormat();

  return (
    <section aria-labelledby="takings-title" className="rounded-lg border border-border bg-card px-4 py-4 sm:px-5">
      <header className="flex items-baseline justify-between gap-3">
        <h2 id="takings-title" className="text-lg">
          {t.live.takingsTitle}
        </h2>
        <span className="text-xs text-muted-foreground tabular">{fill(t.live.takingsSince, { time: fmt.time(since) })}</span>
      </header>

      {!summary ? (
        <p className="mt-3 text-sm text-muted-foreground">{t.live.takingsUnavailable}</p>
      ) : summary.orders === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t.live.takingsEmpty}</p>
      ) : (
        <>
          <p className="mt-3 font-heading text-4xl font-bold tracking-tight tabular">{fmt.money(summary.revenue)}</p>
          <p className="mt-1 text-sm text-muted-foreground tabular">
            {summary.orders} {t.live.orders} · {fmt.money(summary.revenue / summary.orders)} {t.live.averageTicket}
          </p>

          <div className="mt-4">
            <div className="flex h-2 overflow-hidden rounded-full bg-panel" aria-hidden>
              <div className="bg-foreground" style={{ width: `${pct(summary.cash, summary.revenue)}%` }} />
              <div className="bg-yellow" style={{ width: `${pct(summary.card, summary.revenue)}%` }} />
            </div>
            <dl className="mt-2 flex justify-between text-xs tabular">
              <div className="flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-full bg-foreground" />
                <dt className="text-muted-foreground">{t.live.cash}</dt>
                <dd className="font-semibold">{fmt.money(summary.cash)}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-full bg-yellow" />
                <dt className="text-muted-foreground">{t.live.card}</dt>
                <dd className="font-semibold">{fmt.money(summary.card)}</dd>
              </div>
            </dl>
          </div>

          {summary.foods.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <h3 className="mb-2 font-heading text-sm font-bold">{t.live.topDishes}</h3>
              <ol className="grid gap-1.5">
                {summary.foods.slice(0, 5).map((f) => (
                  <li key={f.id} className="flex items-center gap-3 text-sm">
                    <span className="w-8 text-right font-semibold tabular">{f.quantity}×</span>
                    <span className="min-w-0 flex-1 truncate">{f.name}</span>
                    <span className="text-xs text-muted-foreground tabular">{fmt.money(f.revenue)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function pct(part: number, total: number) {
  return total > 0 ? Math.max(0, Math.min(100, (part / total) * 100)) : 0;
}
