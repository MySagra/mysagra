import type { Report } from "./types";

export type BucketSize = "1h" | "4h" | "12h" | "day";

/** One slot of the time chart, with the per-entity numbers needed to filter it. */
export interface Bucket {
  at: string;
  revenue: number;
  cash: number;
  card: number;
  orders: number;
  /** Average time from order to ready, in milliseconds. */
  avgMs: number | null;
  /** id → [quantity, revenue] */
  cats: Record<string, [number, number]>;
  foods: Record<string, [number, number]>;
  /** id → [revenue, cash, card] */
  regs: Record<string, [number, number, number]>;
}

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const STEP: Record<BucketSize, number> = { "1h": HOUR, "4h": 4 * HOUR, "12h": 12 * HOUR, day: DAY };

/** Milliseconds to add to UTC to get the wall clock of `tz` at `ms`. */
function tzOffset(ms: number, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - (ms - (ms % 1000));
}

/** Start of the slot that contains `ms`, on the sagra's wall clock. A day runs from 07:00 to 07:00. */
export function floorToBucket(ms: number, size: BucketSize, tz: string) {
  const off = tzOffset(ms, tz);
  const local = ms + off;
  const start = size === "day" ? Math.floor((local - 7 * HOUR) / DAY) * DAY + 7 * HOUR : Math.floor(local / STEP[size]) * STEP[size];
  return start - off;
}

const nextBucket = (ms: number, size: BucketSize, tz: string) => floorToBucket(ms + STEP[size] * 1.25, size, tz);

const empty = (at: number): Bucket => ({ at: new Date(at).toISOString(), revenue: 0, cash: 0, card: 0, orders: 0, avgMs: null, cats: {}, foods: {}, regs: {} });

/**
 * The backend returns saved intervals plus a live one, each with its own timestamp.
 * Snap them on one grid, add them up, and fill the empty slots so the chart reads as time.
 */
export function buildBuckets(reports: Report[], size: BucketSize, tz: string, range: { from: Date; to: Date }): Bucket[] {
  const map = new Map<number, Bucket & { avgWeight: number }>();
  for (const r of reports) {
    const key = floorToBucket(new Date(r.timestamp).getTime(), size, tz);
    const b = map.get(key) ?? { ...empty(key), avgWeight: 0 };
    b.revenue += Number(r.totalRevenue);
    b.cash += Number(r.totalCashRevenue);
    b.card += Number(r.totalCardRevenue);
    b.orders += r.totalOrders;
    if (r.averageCompletionTime != null && r.totalOrders > 0) {
      const w = b.avgWeight + r.totalOrders;
      b.avgMs = ((b.avgMs ?? 0) * b.avgWeight + Number(r.averageCompletionTime) * r.totalOrders) / w;
      b.avgWeight = w;
    }
    for (const c of r.categoryStats) {
      const prev = b.cats[c.categoryId] ?? [0, 0];
      b.cats[c.categoryId] = [prev[0] + c.quantity, prev[1] + Number(c.revenue)];
      for (const f of c.foodStats) {
        const pf = b.foods[f.foodId] ?? [0, 0];
        b.foods[f.foodId] = [pf[0] + f.quantity, pf[1] + Number(f.revenue)];
      }
    }
    for (const cr of r.cashRegisterStats) {
      const prev = b.regs[cr.cashRegisterId] ?? [0, 0, 0];
      b.regs[cr.cashRegisterId] = [prev[0] + Number(cr.totalRevenue), prev[1] + Number(cr.totalCashRevenue), prev[2] + Number(cr.totalCardRevenue)];
    }
    map.set(key, b);
  }

  const busy = [...map.keys()].filter((k) => (map.get(k)?.orders ?? 0) > 0).sort((a, b) => a - b);
  const end = floorToBucket(Math.min(range.to.getTime(), Date.now()), size, tz);
  // Whole days stay whole; hours start one slot before the first sale and stop at the last
  const first = size === "day" ? floorToBucket(range.from.getTime(), size, tz) : busy.length ? Math.max(busy[0] - STEP[size], floorToBucket(range.from.getTime(), size, tz)) : end;
  const last = size === "day" ? end : busy.length ? Math.max(busy[busy.length - 1], first) : end;

  const out: Bucket[] = [];
  for (let t = first, guard = 0; t <= last && guard < 800; t = nextBucket(t, size, tz), guard++) {
    const b = map.get(t);
    if (b) {
      const { avgWeight: _w, ...rest } = b;
      void _w;
      out.push(rest);
    } else out.push(empty(t));
  }
  return out;
}

/** Slot sizes that make sense for a span: never more than ~200 bars, never a single one. */
export function sizesFor(spanMs: number): BucketSize[] {
  const all: BucketSize[] = ["1h", "4h", "12h", "day"];
  return all.filter((s) => spanMs / STEP[s] <= 200 && (s === "1h" || spanMs / STEP[s] >= 2));
}

export function defaultSize(spanMs: number): BucketSize {
  if (spanMs <= 2 * DAY) return "1h";
  if (spanMs <= 4 * DAY) return "4h";
  return "day";
}
