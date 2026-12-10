"use client";

import {
  Fragment,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BarChart3Icon,
  CalendarRangeIcon,
  ChevronRightIcon,
  ClockIcon,
  CoinsIcon,
  FileSpreadsheetIcon,
  LandmarkIcon,
  LayoutGridIcon,
  LoaderIcon,
  ReceiptIcon,
  SearchIcon,
  ShoppingBagIcon,
  UtensilsCrossedIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/common/field";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useI18n } from "@/lib/i18n/client";
import type { Bucket, BucketSize } from "@/lib/report-buckets";
import type { ReportSummary } from "@/lib/report-summary";
import { cn } from "@/lib/utils";
import {
  CompletionLine,
  CountBars,
  PaymentLines,
  ShareDonut,
  TrendArea,
  type Point,
  type Slice,
} from "./charts";

export type RangeId = "tonight" | "yesterday" | "week" | "month" | "custom";
type Selection = {
  kind: "reg" | "cat" | "food";
  id: string;
  name: string;
} | null;
type Metric = "revenue" | "orders" | "payments";

const SERIES = Array.from({ length: 8 }, (_, i) => `var(--series-${i + 1})`);

/** "1m 14s": short enough for a tile, exact enough to compare nights. */
export function duration(ms: number | null) {
  if (ms == null) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

export function ReportsView({
  range,
  from,
  to,
  customFrom,
  customTo,
  size,
  sizes,
  summary,
  buckets,
  liveAt,
}: {
  range: RangeId;
  from: string;
  to: string;
  customFrom: string;
  customTo: string;
  size: BucketSize;
  sizes: BucketSize[];
  summary: ReportSummary;
  buckets: Bucket[];
  /** Slot that contains "now", drawn in yellow; null when the range is in the past. */
  liveAt: string | null;
}) {
  const { t, locale } = useI18n();
  const fmt = useFormat();
  const { settings, sagraName } = useSagra();
  const r = t.reports;
  const tz = settings.general.timezone;
  const intl = locale === "it" ? "it-IT" : "en-GB";
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [selection, setSelection] = useState<Selection>(null);
  const [exporting, setExporting] = useState(false);
  const empty = summary.orders === 0 && summary.revenue === 0;

  const dayFmt = new Intl.DateTimeFormat(intl, {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const periodLabel = `${dayFmt.format(new Date(from))} – ${dayFmt.format(new Date(new Date(to).getTime() - 1))}`;
  const sameNight =
    new Date(to).getTime() - new Date(from).getTime() <= 24 * 3600 * 1000;

  // Colour follows the category, never its rank: name order picks the slot
  const catColor = useMemo(() => {
    const byName = [...summary.categories].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    const top = new Set(
      [...summary.categories]
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, byName.length > 8 ? 7 : 8)
        .map((c) => c.id),
    );
    const m = new Map<string, string>();
    byName
      .filter((c) => top.has(c.id))
      .forEach((c, i) => m.set(c.id, SERIES[i]));
    return m;
  }, [summary.categories]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    start(() =>
      router.replace(`${pathname}?${next.toString()}`, { scroll: false }),
    );
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const { exportReportToExcel } = await import("@/lib/export-report");
      exportReportToExcel(
        summary,
        buckets,
        size,
        {
          ...r.excel,
          name: r.name,
          qty: r.qty,
          revenue: r.revenue,
          cash: r.cash,
          card: r.card,
          orders: r.orders,
          average: r.average,
          prepTime: r.prepTime,
          share: r.share,
        },
        {
          locale,
          timeZone: tz,
          currency: settings.general.currency,
          sagraName,
          periodLabel,
        },
      );
    } catch {
      toast.error(t.common.errorGeneric);
    } finally {
      setExporting(false);
    }
  };

  return (
    <PageBody>
      <PageHeader
        title={r.title}
        description={r.subtitle}
        actions={
          // Always there, off when there is nothing to export: the header never jumps
          <Button onClick={exportExcel} disabled={exporting || empty}>
            {exporting ? (
              <LoaderIcon className="animate-spin" />
            ) : (
              <FileSpreadsheetIcon />
            )}
            {r.exportExcel}
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <nav
          aria-label={r.title}
          className="inline-flex max-w-full overflow-x-auto rounded-sm bg-panel p-0.5 max-sm:flex-1"
        >
          {(["tonight", "yesterday", "week", "month"] as const).map((id) => (
            <Link
              key={id}
              href={
                id === "tonight"
                  ? "/manage/reports"
                  : `/manage/reports?range=${id}`
              }
              scroll={false}
              aria-current={range === id ? "page" : undefined}
              className={cn(
                "flex h-9 shrink-0 items-center justify-center rounded-[6px] px-3.5 text-sm font-semibold whitespace-nowrap transition-colors max-sm:flex-1",
                range === id
                  ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
                  : "text-muted-foreground hover:text-foreground",
                // Phones are for the night in progress: long ranges only on wider screens
                (id === "week" || id === "month") &&
                  range !== id &&
                  "max-sm:hidden",
              )}
            >
              {r.ranges[id]}
            </Link>
          ))}
        </nav>
        <CustomRange
          active={range === "custom"}
          label={range === "custom" ? periodLabel : r.ranges.custom}
          from={customFrom}
          to={customTo}
        />
        {/* Phones: the period and the grouping get a line of their own, edge to edge */}
        <div className="flex flex-1 items-center gap-2 max-sm:basis-full">
          {range !== "custom" && (
            <span className="min-w-0 truncate px-1 text-sm text-muted-foreground tabular">
              {periodLabel}
            </span>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {pending && (
              <LoaderIcon className="size-4 animate-spin text-muted-foreground" />
            )}
            {/* Always in place; off when there is only one sensible grouping or no data */}
            {sizes.length > 0 && (
              <div className="w-40">
                <NativeSelect
                  aria-label={r.sizeLabel}
                  disabled={sizes.length < 2 || empty}
                  value={size}
                  onChange={(e) => setParam("group", e.target.value)}
                >
                  {sizes.map((s) => (
                    <option key={s} value={s}>
                      {r.sizes[s]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}
          </div>
        </div>
      </div>

      {empty ? (
        <div className="mt-6 flex flex-col items-center rounded-lg border border-border bg-card px-6 py-16 text-center">
          <span className="mb-4 grid size-12 place-items-center rounded-md bg-yellow-soft">
            <BarChart3Icon className="size-5" />
          </span>
          <p className="font-heading text-lg font-bold">{r.empty}</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {r.emptyHint}
          </p>
        </div>
      ) : (
        <div
          className={cn(
            "mt-5 grid gap-5 transition-opacity",
            pending && "opacity-60",
          )}
        >
          <section
            aria-label={r.revenue}
            className="grid grid-cols-2 gap-3 xl:grid-cols-4"
          >
            <Kpi
              icon={<CoinsIcon />}
              label={r.revenue}
              value={fmt.money(summary.revenue)}
              hint={`${fmt.money(summary.cash)} ${r.cash.toLowerCase()} · ${fmt.money(summary.card)} ${r.card.toLowerCase()}`}
            />
            <Kpi
              icon={<ShoppingBagIcon />}
              label={r.orders}
              value={String(summary.orders)}
            />
            <Kpi
              icon={<ReceiptIcon />}
              label={r.average}
              value={
                summary.orders
                  ? fmt.money(summary.revenue / summary.orders)
                  : "—"
              }
              hint={r.perOrder}
            />
            <Kpi
              icon={<ClockIcon />}
              label={r.prepTime}
              value={duration(summary.avgMs)}
              hint={r.prepHint}
            />
          </section>

          {/*
            Main column sets the height; the sidebar fills it exactly. Casse and Categorie have a
            fixed size whatever the period, so the page keeps its layout and only the data changes;
            Piatti takes the rest and scrolls inside.
          */}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="grid min-w-0 content-start gap-5">
              <TrendCard
                buckets={buckets}
                size={size}
                sameNight={sameNight}
                selection={selection}
                onClear={() => setSelection(null)}
                liveAt={liveAt}
              />
              <div className="grid gap-5 lg:grid-cols-2">
                <CategoryShare
                  summary={summary}
                  colorOf={catColor}
                  selection={selection}
                  onPick={setSelection}
                />
                <CompletionCard
                  buckets={buckets}
                  size={size}
                  sameNight={sameNight}
                  avgMs={summary.avgMs}
                />
              </div>
            </div>

            <aside className="grid gap-5 md:grid-cols-2 xl:flex xl:h-0 xl:min-h-full xl:flex-col">
              <RegistersCard
                registers={summary.registers}
                selection={selection}
                onPick={setSelection}
                className="xl:shrink-0"
              />
              <CategoriesCard
                categories={summary.categories}
                total={summary.revenue}
                colorOf={catColor}
                selection={selection}
                onPick={setSelection}
                className="xl:shrink-0"
              />
              <DishesCard
                foods={summary.foods}
                selection={selection}
                onPick={setSelection}
                className="md:col-span-2 xl:min-h-[12rem] xl:flex-1"
              />
            </aside>
          </div>
        </div>
      )}
    </PageBody>
  );
}

function CustomRange({
  active,
  label,
  from,
  to,
}: {
  active: boolean;
  label: string;
  from: string;
  to: string;
}) {
  const { t } = useI18n();
  const r = t.reports;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 items-center gap-2 rounded-sm border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors",
            active
              ? "border-foreground bg-yellow-soft"
              : "border-input text-muted-foreground hover:bg-panel hover:text-foreground",
          )}
        >
          <CalendarRangeIcon className="size-4" />
          <span className="tabular">{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-4">
        <form action="/manage/reports" className="grid gap-3">
          <input type="hidden" name="range" value="custom" />
          <div>
            <p className="font-heading text-sm font-bold">{r.customTitle}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {r.customHint}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1.5 text-xs font-semibold">
              {r.from}
              <Input
                type="date"
                name="from"
                defaultValue={from}
                required
                className="tabular"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold">
              {r.to}
              <Input
                type="date"
                name="to"
                defaultValue={to}
                className="tabular"
              />
            </label>
          </div>
          <Button type="submit" variant="ink">
            {r.apply}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function Kpi({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm leading-tight text-muted-foreground">{label}</p>
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-yellow-soft text-foreground [&_svg]:size-4">
          {icon}
        </span>
      </div>
      <p className="mt-2 truncate font-heading text-2xl font-bold tabular sm:text-3xl">
        {value}
      </p>
      {hint && (
        <p className="mt-1 text-xs text-pretty text-muted-foreground tabular">
          {hint}
        </p>
      )}
    </div>
  );
}

function useSlotLabel(size: BucketSize, sameNight: boolean) {
  const { locale } = useI18n();
  const { settings } = useSagra();
  const intl = locale === "it" ? "it-IT" : "en-GB";
  const timeZone = settings.general.timezone;
  return useMemo(() => {
    const f = new Intl.DateTimeFormat(
      intl,
      size === "day"
        ? { timeZone, weekday: "short", day: "numeric", month: "short" }
        : sameNight
          ? { timeZone, hour: "2-digit", minute: "2-digit" }
          : {
              timeZone,
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            },
    );
    return (iso: string) => f.format(new Date(iso));
  }, [intl, size, sameNight, timeZone]);
}

function useCompactMoney() {
  const { locale } = useI18n();
  const { settings } = useSagra();
  return useMemo(() => {
    const f = new Intl.NumberFormat(locale === "it" ? "it-IT" : "en-GB", {
      style: "currency",
      currency: settings.general.currency,
      currencyDisplay: "narrowSymbol",
      notation: "compact",
      maximumFractionDigits: 1,
    });
    return (n: number) => f.format(n);
  }, [locale, settings.general.currency]);
}

function TrendCard({
  buckets,
  size,
  sameNight,
  selection,
  onClear,
  liveAt,
}: {
  buckets: Bucket[];
  size: BucketSize;
  sameNight: boolean;
  selection: Selection;
  onClear: () => void;
  liveAt: string | null;
}) {
  const { t } = useI18n();
  const r = t.reports;
  const fmt = useFormat();
  const compact = useCompactMoney();
  const slot = useSlotLabel(size, sameNight);
  const [picked, setPicked] = useState<Metric>("revenue");

  // What each metric means for the current filter: a till has no order count, a dish has no payment split
  const metrics: Metric[] = !selection
    ? ["revenue", "orders", "payments"]
    : selection.kind === "reg"
      ? ["revenue", "payments"]
      : ["revenue", "orders"];
  const metric = metrics.includes(picked) ? picked : "revenue";
  const countLabel =
    selection && selection.kind !== "reg" ? r.metrics.pieces : r.metrics.orders;

  const data: Point[] = buckets.map((b) => {
    const label = slot(b.at);
    if (!selection)
      return {
        at: b.at,
        label,
        value: metric === "orders" ? b.orders : b.revenue,
        cash: b.cash,
        card: b.card,
      };
    if (selection.kind === "reg") {
      const [rev, cash, card] = b.regs[selection.id] ?? [0, 0, 0];
      return { at: b.at, label, value: rev, cash, card };
    }
    const [qty, rev] = (selection.kind === "cat" ? b.cats : b.foods)[
      selection.id
    ] ?? [0, 0];
    return { at: b.at, label, value: metric === "orders" ? qty : rev };
  });

  return (
    <section className="min-w-0 rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="mr-auto min-w-0">
          <h2 className="text-lg">{r.byTime}</h2>
          {selection ? (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm">
              <span className="text-muted-foreground">{r.filtered}</span>
              <span className="truncate font-semibold">{selection.name}</span>
              <button
                type="button"
                onClick={onClear}
                className="ml-1 inline-flex items-center gap-1 rounded-full bg-yellow-soft px-2 py-0.5 text-xs font-semibold hover:bg-yellow"
              >
                <XIcon className="size-3" />
                {r.clearFilter}
              </button>
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-muted-foreground">{r.pickHint}</p>
          )}
        </div>
        <div
          role="tablist"
          aria-label={r.byTime}
          className="inline-flex rounded-sm bg-panel p-0.5"
        >
          {metrics.map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={metric === m}
              onClick={() => setPicked(m)}
              className={cn(
                "h-8 rounded-[6px] px-3 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm",
                metric === m
                  ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m === "orders" ? countLabel : r.metrics[m]}
            </button>
          ))}
        </div>
      </header>
      <div className="h-72 px-2 pt-4 pb-2 sm:px-3">
        {metric === "payments" ? (
          <PaymentLines
            data={data}
            format={fmt.money}
            compact={compact}
            labels={{ cash: r.cash, card: r.card }}
          />
        ) : metric === "orders" ? (
          <CountBars data={data} name={countLabel} liveAt={liveAt} />
        ) : (
          <TrendArea
            data={data}
            name={r.metrics.revenue}
            format={fmt.money}
            compact={compact}
          />
        )}
      </div>
      {/* Same legend row for every metric, so switching never changes the card's height */}
      <div className="flex h-8 items-start gap-4 px-5 text-xs text-muted-foreground">
        {metric === "payments" ? (
          <>
            <LegendKey color="var(--chart-main)" line label={r.cash} />
            <LegendKey color="var(--chart-ink)" line label={r.card} />
          </>
        ) : metric === "orders" ? (
          <>
            <LegendKey color="var(--chart-ink)" label={countLabel} />
            {liveAt && (
              <LegendKey color="var(--chart-main)" label={r.liveSlot} />
            )}
          </>
        ) : (
          <LegendKey color="var(--chart-main)" line label={r.metrics.revenue} />
        )}
      </div>
      <table className="sr-only">
        <tbody>
          {data.map((p) => (
            <tr key={p.at}>
              <td>{p.label}</td>
              <td>{p.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function LegendKey({
  color,
  label,
  line,
}: {
  color: string;
  label: string;
  line?: boolean;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className={line ? "h-0.5 w-4 rounded-full" : "size-2.5 rounded-[3px]"}
        style={{ background: color }}
      />
      {label}
    </span>
  );
}

function CategoryShare({
  summary,
  colorOf,
  selection,
  onPick,
}: {
  summary: ReportSummary;
  colorOf: Map<string, string>;
  selection: Selection;
  onPick: (s: Selection) => void;
}) {
  const { t } = useI18n();
  const r = t.reports;
  const fmt = useFormat();
  const total = summary.categories.reduce((n, c) => n + c.revenue, 0);
  const pieces = summary.categories.reduce((n, c) => n + c.quantity, 0);
  const colored = summary.categories.filter((c) => colorOf.has(c.id));
  const rest = summary.categories.filter((c) => !colorOf.has(c.id));
  const all: Slice[] = [
    ...colored.map((c) => ({
      id: c.id,
      name: c.name,
      value: c.revenue,
      color: colorOf.get(c.id)!,
    })),
    ...(rest.length
      ? [
          {
            id: "__other__",
            name: r.other,
            value: rest.reduce((n, c) => n + c.revenue, 0),
            color: "var(--series-other)",
          },
        ]
      : []),
  ].sort((a, b) => b.value - a.value);
  // At most six rows, whatever the period: the five largest and the rest as "Altre", so the card keeps its height
  const MAX_ROWS = 6;
  const head = all.filter((x) => x.id !== "__other__").slice(0, MAX_ROWS - 1);
  const slices: Slice[] =
    all.length <= MAX_ROWS
      ? all
      : [
          ...head,
          {
            id: "__other__",
            name: r.other,
            value: total - head.reduce((n, x) => n + x.value, 0),
            color: "var(--series-other)",
          },
        ];
  const active = selection?.kind === "cat" ? selection.id : null;
  const pick = (id: string) => {
    if (id === "__other__") return;
    const c = summary.categories.find((x) => x.id === id);
    if (c) onPick(active === id ? null : { kind: "cat", id, name: c.name });
  };

  return (
    <section className="min-w-0 rounded-lg border border-border bg-card p-4 sm:p-5">
      <h2 className="text-lg">{r.categories}</h2>
      <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row lg:flex-col 2xl:flex-row">
        <div className="size-44 shrink-0">
          <ShareDonut
            slices={slices}
            total={String(pieces)}
            unit={r.pieces}
            active={active}
            onPick={pick}
          />
        </div>
        <ul className="grid min-h-[13.25rem] w-full min-w-0 content-center gap-0.5 text-sm">
          {slices.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => pick(s.id)}
                disabled={s.id === "__other__"}
                aria-pressed={active === s.id}
                className={cn(
                  "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-panel disabled:hover:bg-transparent",
                  active === s.id && "bg-yellow-soft hover:bg-yellow-soft",
                )}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: s.color }}
                />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <span className="text-muted-foreground tabular">
                  {fmt.money(s.value)}
                </span>
                <span className="w-11 text-right font-semibold tabular">
                  {total ? Math.round((s.value / total) * 100) : 0}%
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function CompletionCard({
  buckets,
  size,
  sameNight,
  avgMs,
}: {
  buckets: Bucket[];
  size: BucketSize;
  sameNight: boolean;
  avgMs: number | null;
}) {
  const { t } = useI18n();
  const r = t.reports;
  const slot = useSlotLabel(size, sameNight);
  const data: Point[] = buckets
    .filter((b) => b.avgMs != null)
    .map((b) => ({
      at: b.at,
      label: slot(b.at),
      value: Math.round(((b.avgMs ?? 0) / 60000) * 10) / 10,
    }));
  return (
    <section className="min-w-0 rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg">{r.completionTitle}</h2>
        <span className="font-heading text-lg font-bold tabular">
          {duration(avgMs)}
        </span>
      </div>
      {data.length === 0 ? (
        <p className="mt-10 mb-8 text-center text-sm text-muted-foreground">
          {r.completionNone}
        </p>
      ) : (
        <div className="mt-4 h-48">
          <CompletionLine data={data} unit={(n) => duration(n * 60000)} />
        </div>
      )}
    </section>
  );
}

function SideCard({
  icon,
  title,
  count,
  action,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card",
        className,
      )}
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
        <h2 className="text-sm font-bold">{title}</h2>
        {count !== undefined && (
          <span className="text-xs text-muted-foreground tabular">{count}</span>
        )}
        {action && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </section>
  );
}

function PickRow({
  active,
  onClick,
  share,
  children,
}: {
  active: boolean;
  onClick: () => void;
  share?: number;
  children: React.ReactNode;
}) {
  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        aria-pressed={active}
        onClick={onClick}
        className={cn(
          "relative flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors",
          active ? "bg-yellow-soft" : "hover:bg-panel",
        )}
      >
        {share !== undefined && !active && (
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 bg-panel/70 dark:bg-panel"
            style={{ width: `${Math.max(share * 100, 0.5)}%` }}
          />
        )}
        <span className="relative flex min-w-0 flex-1 items-center gap-3">
          {children}
        </span>
      </button>
    </li>
  );
}

function SearchBox({
  value,
  onChange,
  placeholder,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  return (
    <label className="relative block shrink-0 border-y border-border">
      <span className="sr-only">{placeholder}</span>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full bg-transparent pr-4 pl-10 text-sm outline-none placeholder:text-muted-foreground focus-visible:bg-panel/60"
      />
    </label>
  );
}

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/**
 * A list that never scrolls inside its card: it shows only the rows that fit whole in the room
 * it is given, and when some are left out a footer opens all of them in a dialog with a search.
 * The card keeps the same size whatever the data, and no row is ever cut by the card's edge.
 */
/** From xl the sidebar has a fixed height and the cards share it; below, the page scrolls. */
const WIDE = "(min-width: 80rem)";
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/** Rows a card shows below xl, where it is as tall as its content. */
const NARROW_ROWS = 8;

function FitList<T>({
  items,
  keyOf,
  renderRow,
  matches,
  moreLabel,
  searchLabel,
  empty,
  rows,
  rowEstimate = 42,
  className,
}: {
  items: T[];
  keyOf: (item: T) => string;
  renderRow: (item: T, onPicked?: () => void) => React.ReactNode;
  matches: (item: T, q: string) => boolean;
  moreLabel: string;
  searchLabel: string;
  empty: string;
  /** A fixed number of row slots; without it the list fills the room its parent gives it. */
  rows?: number;
  rowEstimate?: number;
  className?: string;
}) {
  const { t } = useI18n();
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [room, setRoom] = useState<{ box: number; row: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const wide = useWide();

  // Measure one row and the room before paint, and again whenever the card is resized
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const row =
        listRef.current?.firstElementChild?.getBoundingClientRect().height ?? 0;
      setRoom((prev) => {
        const next = { box: box.clientHeight, row: row || prev?.row || 0 };
        return prev && prev.box === next.box && prev.row === next.row
          ? prev
          : next;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [items.length]);

  // The footer is always there (it opens the search), so the card's height never depends on the data
  const FOOTER = 40;
  const row = room?.row || rowEstimate;
  // Below xl: as tall as the rows it shows, never an empty strip above the footer
  const shown = !wide
    ? Math.min(items.length, NARROW_ROWS)
    : rows
      ? Math.min(items.length, rows)
      : room
        ? Math.min(
            items.length,
            Math.max(1, Math.floor((room.box - FOOTER) / row)),
          )
        : items.length;
  const hidden = items.length - shown;
  const found = items.filter((it) => matches(it, norm(q.trim())));

  return (
    <div
      ref={boxRef}
      className={cn("flex min-h-0 flex-col overflow-hidden", className)}
      style={
        wide && rows ? { height: Math.ceil(rows * row) + FOOTER } : undefined
      }
    >
      {items.length === 0 ? (
        <p className="px-4 py-5 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul ref={listRef}>
          {items.slice(0, shown).map((it) => (
            <Fragment key={keyOf(it)}>{renderRow(it)}</Fragment>
          ))}
        </ul>
      )}
      {items.length > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-auto flex h-10 shrink-0 items-center justify-between gap-2 border-t border-border px-4 text-sm font-semibold transition-colors hover:bg-panel"
        >
          {moreLabel}
          <span className="flex items-center gap-1 text-xs text-muted-foreground tabular">
            {hidden > 0 && `+${hidden}`}
            <ChevronRightIcon className="size-4" />
          </span>
        </button>
      )}

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setQ("");
        }}
      >
        <DialogContent
          className="flex max-h-[85svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
          // With a mouse the search is ready to type in; on touch it waits, so no keyboard pops up
          onOpenAutoFocus={(e) => {
            if (!window.matchMedia("(pointer: fine)").matches) return;
            e.preventDefault();
            searchRef.current?.focus();
          }}
        >
          <DialogHeader className="px-5 pt-5 pb-3">
            <DialogTitle className="flex items-baseline gap-2">
              {moreLabel}
              <span className="text-sm font-normal text-muted-foreground tabular">
                {items.length}
              </span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              {searchLabel}
            </DialogDescription>
          </DialogHeader>
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder={searchLabel}
            inputRef={searchRef}
          />
          {found.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">
              {t.reports.noMatch}
            </p>
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {found.map((it) => (
                <Fragment key={keyOf(it)}>
                  {renderRow(it, () => setOpen(false))}
                </Fragment>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RegistersCard({
  registers,
  selection,
  onPick,
  className,
}: {
  registers: ReportSummary["registers"];
  selection: Selection;
  onPick: (s: Selection) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const r = t.reports;
  const fmt = useFormat();
  return (
    <SideCard
      icon={<LandmarkIcon />}
      title={r.registers}
      count={registers.length}
      className={className}
    >
      {/* One till slot, the busiest first; the others are one tap away */}
      <FitList
        items={[...registers].sort((a, b) => b.revenue - a.revenue)}
        keyOf={(reg) => reg.id}
        matches={(reg, q) => norm(reg.name).includes(q)}
        moreLabel={r.allRegisters}
        searchLabel={r.searchRegisters}
        empty={r.noRegisters}
        rows={1}
        rowEstimate={82}
        renderRow={(reg, onPicked) => {
          const active = selection?.kind === "reg" && selection.id === reg.id;
          const cashPct = reg.revenue
            ? Math.round((reg.cash / reg.revenue) * 100)
            : 0;
          return (
            <PickRow
              active={active}
              onClick={() => {
                onPick(
                  active ? null : { kind: "reg", id: reg.id, name: reg.name },
                );
                onPicked?.();
              }}
            >
              <span className="min-w-0 flex-1 py-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">{reg.name}</span>
                  <span className="font-semibold tabular">
                    {fmt.money(reg.revenue)}
                  </span>
                </span>
                <span className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-[var(--chart-ink)]">
                  <span
                    className="h-full border-r-2 border-card bg-[var(--chart-main)]"
                    style={{ width: `${cashPct}%` }}
                  />
                </span>
                <span className="mt-1 flex justify-between text-xs text-muted-foreground tabular">
                  <span>
                    {r.cash} {cashPct}%
                  </span>
                  <span>
                    {r.card} {100 - cashPct}%
                  </span>
                </span>
              </span>
            </PickRow>
          );
        }}
      />
    </SideCard>
  );
}

function CategoriesCard({
  categories,
  total,
  colorOf,
  selection,
  onPick,
  className,
}: {
  categories: ReportSummary["categories"];
  total: number;
  colorOf: Map<string, string>;
  selection: Selection;
  onPick: (s: Selection) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const r = t.reports;
  const fmt = useFormat();
  const sorted = [...categories].sort((a, b) => b.revenue - a.revenue);
  return (
    <SideCard
      icon={<LayoutGridIcon />}
      title={r.categories}
      count={categories.length}
      className={className}
    >
      {/* Three category slots, the best-selling first */}
      <FitList
        items={sorted}
        keyOf={(c) => c.id}
        matches={(c, q) => norm(c.name).includes(q)}
        moreLabel={r.allCategories}
        searchLabel={r.searchCategories}
        empty={r.noMatch}
        rows={3}
        renderRow={(c, onPicked) => {
          const active = selection?.kind === "cat" && selection.id === c.id;
          return (
            <PickRow
              active={active}
              share={total ? c.revenue / total : 0}
              onClick={() => {
                onPick(active ? null : { kind: "cat", id: c.id, name: c.name });
                onPicked?.();
              }}
            >
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{
                  background: colorOf.get(c.id) ?? "var(--series-other)",
                }}
              />
              <span className="min-w-0 flex-1 truncate font-medium">
                {c.name}
              </span>
              <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular">
                {c.quantity}×
              </span>
              <span className="w-20 shrink-0 text-right font-semibold tabular">
                {fmt.money(c.revenue)}
              </span>
            </PickRow>
          );
        }}
      />
    </SideCard>
  );
}

function DishesCard({
  foods,
  selection,
  onPick,
  className,
}: {
  foods: ReportSummary["foods"];
  selection: Selection;
  onPick: (s: Selection) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const r = t.reports;
  const fmt = useFormat();
  const [by, setBy] = useState<"qty" | "revenue">("qty");
  const sorted = [...foods].sort((a, b) =>
    by === "qty" ? b.quantity - a.quantity : b.revenue - a.revenue,
  );
  const rank = new Map(sorted.map((f, i) => [f.id, i + 1]));
  const max = Math.max(
    ...foods.map((f) => (by === "qty" ? f.quantity : f.revenue)),
    1,
  );

  return (
    <SideCard
      icon={<UtensilsCrossedIcon />}
      title={r.topDishes}
      className={className}
      action={
        <div className="inline-flex rounded-sm bg-panel p-0.5">
          {(["qty", "revenue"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={by === k}
              onClick={() => setBy(k)}
              className={cn(
                "h-7 rounded-[5px] px-2.5 text-xs font-semibold transition-colors",
                by === k
                  ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {k === "qty" ? r.byQty : r.byRevenue}
            </button>
          ))}
        </div>
      }
    >
      {/* Takes the rest of the sidebar: as many dishes as fit, the others in the dialog */}
      <FitList
        items={sorted}
        keyOf={(f) => f.id}
        matches={(f, q) => norm(`${f.name} ${f.category}`).includes(q)}
        moreLabel={r.allDishes}
        searchLabel={r.searchDishes}
        empty={r.noMatch}
        className="flex-1"
        renderRow={(f, onPicked) => {
          const active = selection?.kind === "food" && selection.id === f.id;
          const n = rank.get(f.id) ?? 0;
          return (
            <PickRow
              active={active}
              share={(by === "qty" ? f.quantity : f.revenue) / max}
              onClick={() => {
                onPick(
                  active ? null : { kind: "food", id: f.id, name: f.name },
                );
                onPicked?.();
              }}
            >
              <span
                className={cn(
                  "w-5 shrink-0 text-center text-xs font-bold tabular",
                  n <= 3 ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {n}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{f.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {f.category}
                </span>
              </span>
              <span className="w-20 shrink-0 text-right tabular">
                <span className="block font-semibold">
                  {by === "qty" ? `${f.quantity}×` : fmt.money(f.revenue)}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {by === "qty" ? fmt.money(f.revenue) : `${f.quantity}×`}
                </span>
              </span>
            </PickRow>
          );
        }}
      />
    </SideCard>
  );
}
