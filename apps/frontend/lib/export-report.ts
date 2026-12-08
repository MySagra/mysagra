import XLSX from "xlsx-js-style";
import type { Bucket, BucketSize } from "./report-buckets";
import type { ReportSummary } from "./report-summary";

export interface ReportExportLabels {
  summary: string;
  trend: string;
  dishes: string;
  categories: string;
  registers: string;
  period: string;
  generated: string;
  total: string;
  dateTime: string;
  category: string;
  avgMinutes: string;
  value: string;
  name: string;
  qty: string;
  revenue: string;
  cash: string;
  card: string;
  orders: string;
  average: string;
  prepTime: string;
  share: string;
}

// MySagra look: ink headers on the brand yellow, warm grey bands, ink totals
const FONT = "Arial";
const YELLOW = "FECC01";
const YELLOW_SOFT = "FFF4C2";
const INK = "111111";
const MUTED = "5C5E66";
const LINE = "E6E4DD";
const BAND = "FAFAF7";

const border = { bottom: { style: "thin", color: { rgb: LINE } } } as const;
const base: XLSX.CellStyle = { font: { name: FONT, sz: 11, color: { rgb: INK } }, border, alignment: { vertical: "center" } };
const head: XLSX.CellStyle = {
  font: { name: FONT, sz: 11, bold: true, color: { rgb: INK } },
  fill: { fgColor: { rgb: YELLOW } },
  alignment: { vertical: "center", horizontal: "left" },
  border: { bottom: { style: "medium", color: { rgb: INK } } },
};
const total: XLSX.CellStyle = {
  font: { name: FONT, sz: 11, bold: true, color: { rgb: INK } },
  fill: { fgColor: { rgb: YELLOW_SOFT } },
  border: { top: { style: "medium", color: { rgb: INK } } },
};
const title: XLSX.CellStyle = { font: { name: FONT, sz: 16, bold: true, color: { rgb: INK } } };
const subtitle: XLSX.CellStyle = { font: { name: FONT, sz: 10, color: { rgb: MUTED } } };

type Kind = "text" | "money" | "int" | "pct" | "dec";
/** A value, or a number with its own format when one column mixes kinds (the summary sheet). */
type Cell = string | number | null | { v: number | null; kind: Kind };

const FORMAT: Record<Exclude<Kind, "text" | "money">, string> = { int: "#,##0", dec: "0.0", pct: "0.0%" };

function cell(raw: Cell, columnKind: Kind, style: XLSX.CellStyle, moneyFmt: string): XLSX.CellObject {
  const kind = raw !== null && typeof raw === "object" ? raw.kind : columnKind;
  const v = raw !== null && typeof raw === "object" ? raw.v : raw;
  if (v === null || v === "") return { v: "", t: "s", s: style };
  if (kind === "text" || typeof v === "string") return { v: String(v), t: "s", s: style };
  const right = { ...style, alignment: { ...(style.alignment ?? {}), horizontal: "right" as const } };
  return { v, t: "n", z: kind === "money" ? moneyFmt : FORMAT[kind], s: right };
}

const MAX_WIDTH = 60;

/**
 * Column widths from what each cell will show, so nothing is cut: the longest text
 * (bold and large fonts count wider) plus some air. Text past the cap wraps instead.
 */
function fitColumns(aoa: XLSX.CellObject[][], shown: (c: XLSX.CellObject) => string) {
  const widths: number[] = [];
  for (const row of aoa) {
    row.forEach((c, j) => {
      if (!c) return;
      const text = shown(c);
      const font = c.s?.font;
      const scale = (font?.sz ?? 11) / 11 * (font?.bold ? 1.12 : 1);
      const longest = Math.max(...text.split(/\r?\n/).map((line) => line.length));
      widths[j] = Math.max(widths[j] ?? 8, Math.ceil(longest * scale * 1.1) + 3);
    });
  }
  for (const row of aoa) {
    row.forEach((c) => {
      if (c && shown(c).length > MAX_WIDTH) c.s = { ...c.s, alignment: { ...(c.s?.alignment ?? {}), wrapText: true, vertical: "top" } };
    });
  }
  return widths.map((w) => ({ wch: Math.min(w, MAX_WIDTH) }));
}

/** One sheet: title, info lines, a yellow header, banded rows, an optional total row. */
function sheet(
  heading: string,
  info: string[],
  columns: { label: string; kind: Kind }[],
  rows: Cell[][],
  totals: Cell[] | null,
  moneyFmt: string,
  shown: (c: XLSX.CellObject) => string
) {
  const aoa: XLSX.CellObject[][] = [
    [{ v: heading, t: "s", s: title }],
    ...info.map((line) => [{ v: line, t: "s", s: subtitle } as XLSX.CellObject]),
    [],
    columns.map((c) => ({ v: c.label, t: "s", s: c.kind === "text" ? head : { ...head, alignment: { horizontal: "right", vertical: "center" } } })),
    ...rows.map((r, i) =>
      columns.map((c, j) => cell(r[j] ?? null, c.kind, i % 2 ? { ...base, fill: { fgColor: { rgb: BAND } } } : base, moneyFmt))
    ),
  ];
  if (totals) aoa.push(columns.map((c, j) => cell(totals[j] ?? null, c.kind, total, moneyFmt)));
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = fitColumns(aoa, shown);
  ws["!rows"] = [{ hpt: 26 }, ...info.map(() => ({ hpt: 15 })), { hpt: 8 }, { hpt: 22 }];
  return ws;
}

export function exportReportToExcel(
  summary: ReportSummary,
  buckets: Bucket[],
  size: BucketSize,
  l: ReportExportLabels,
  opts: { locale: string; timeZone: string; currency: string; sagraName: string; periodLabel: string }
) {
  const intl = opts.locale === "it" ? "it-IT" : "en-GB";
  const symbol =
    new Intl.NumberFormat(intl, { style: "currency", currency: opts.currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? opts.currency;
  // Real numbers with a currency format, so totals and formulas keep working in Excel
  const moneyFmt = `#,##0.00 "${symbol.replace(/"/g, "")}"`;
  const period = [opts.sagraName, `${l.period}: ${opts.periodLabel}`, `${l.generated} ${new Date().toLocaleString(intl, { timeZone: opts.timeZone })}`];
  // What Excel will display, to size the columns: same separators and symbol as the formats above
  const money = new Intl.NumberFormat(intl, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const plain = new Intl.NumberFormat(intl, { maximumFractionDigits: 1 });
  const shown = (c: XLSX.CellObject) => {
    if (c.t !== "n") return String(c.v ?? "");
    const n = Number(c.v);
    if (c.z === moneyFmt) return `${money.format(n)} ${symbol}`;
    if (c.z === FORMAT.pct) return `${plain.format(n * 100)}%`;
    return plain.format(n);
  };
  const minutes = (ms: number | null) => (ms == null ? null : Math.round((ms / 60000) * 10) / 10);
  const share = (v: number, of: number) => (of ? v / of : 0);
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      l.summary,
      period,
      [
        { label: "", kind: "text" },
        { label: l.value, kind: "money" },
      ],
      [
        [l.revenue, summary.revenue],
        [l.cash, summary.cash],
        [l.card, summary.card],
        [l.average, summary.orders ? summary.revenue / summary.orders : 0],
        [l.orders, { v: summary.orders, kind: "int" }],
        [`${l.prepTime} (min)`, { v: minutes(summary.avgMs), kind: "dec" }],
      ],
      null,
      moneyFmt,
      shown
    ),
    l.summary
  );

  const dateFmt = new Intl.DateTimeFormat(
    intl,
    size === "day" ? { timeZone: opts.timeZone, weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" } : { timeZone: opts.timeZone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }
  );
  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      l.trend,
      period,
      [
        { label: l.dateTime, kind: "text" },
        { label: l.revenue, kind: "money" },
        { label: l.cash, kind: "money" },
        { label: l.card, kind: "money" },
        { label: l.orders, kind: "int" },
        { label: l.avgMinutes, kind: "dec" },
      ],
      buckets.map((b) => [dateFmt.format(new Date(b.at)), b.revenue, b.cash, b.card, b.orders, minutes(b.avgMs)]),
      [l.total, summary.revenue, summary.cash, summary.card, summary.orders, minutes(summary.avgMs)],
      moneyFmt,
      shown
    ),
    l.trend
  );

  const qtyTotal = summary.foods.reduce((n, f) => n + f.quantity, 0);
  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      l.dishes,
      period,
      [
        { label: l.name, kind: "text" },
        { label: l.category, kind: "text" },
        { label: l.qty, kind: "int" },
        { label: l.revenue, kind: "money" },
        { label: l.share, kind: "pct" },
      ],
      summary.foods.map((f) => [f.name, f.category, f.quantity, f.revenue, share(f.revenue, summary.revenue)]),
      [l.total, "", qtyTotal, summary.foods.reduce((n, f) => n + f.revenue, 0), null],
      moneyFmt,
      shown
    ),
    l.dishes
  );

  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      l.categories,
      period,
      [
        { label: l.name, kind: "text" },
        { label: l.qty, kind: "int" },
        { label: l.revenue, kind: "money" },
        { label: l.share, kind: "pct" },
      ],
      summary.categories.map((c) => [c.name, c.quantity, c.revenue, share(c.revenue, summary.revenue)]),
      [l.total, summary.categories.reduce((n, c) => n + c.quantity, 0), summary.categories.reduce((n, c) => n + c.revenue, 0), null],
      moneyFmt,
      shown
    ),
    l.categories
  );

  XLSX.utils.book_append_sheet(
    wb,
    sheet(
      l.registers,
      period,
      [
        { label: l.name, kind: "text" },
        { label: l.cash, kind: "money" },
        { label: l.card, kind: "money" },
        { label: l.revenue, kind: "money" },
      ],
      summary.registers.map((r) => [r.name, r.cash, r.card, r.revenue]),
      [
        l.total,
        summary.registers.reduce((n, r) => n + r.cash, 0),
        summary.registers.reduce((n, r) => n + r.card, 0),
        summary.registers.reduce((n, r) => n + r.revenue, 0),
      ],
      moneyFmt,
      shown
    ),
    l.registers
  );

  const slug = opts.sagraName.toLowerCase().normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "mysagra";
  XLSX.writeFile(wb, `report-${slug}-${new Date().toISOString().slice(0, 10)}.xlsx`, { compression: true });
}
