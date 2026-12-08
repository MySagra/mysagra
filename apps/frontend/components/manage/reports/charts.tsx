"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";

export interface Point {
  at: string;
  label: string;
  value: number;
  cash?: number;
  card?: number;
}

const axis = { fontSize: 11, fill: "var(--muted-foreground)" };

/** Floating card that follows the pointer: the slot, then one line per value. */
function TipCard({ title, rows }: { title: string; rows: { color?: string; label: string; value: string }[] }) {
  return (
    <div className="min-w-36 rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lifted">
      <p className="mb-1 font-semibold">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2 tabular">
          {r.color && <span className="size-2 shrink-0 rounded-full" style={{ background: r.color }} />}
          <span className="text-muted-foreground">{r.label}</span>
          <span className="ml-auto pl-3 font-semibold">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

/** One measure over time: area for money and counts. */
export function TrendArea({ data, format, name, compact }: { data: Point[]; format: (n: number) => string; name: string; compact: (n: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-main)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--chart-main)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={24} interval="preserveStartEnd" />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={compact} allowDecimals={false} />
        <Tooltip
          cursor={{ stroke: "var(--foreground)", strokeOpacity: 0.25, strokeWidth: 1 }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TipCard title={(payload[0].payload as Point).label} rows={[{ color: "var(--chart-main)", label: name, value: format(Number(payload[0].value)) }]} />
            ) : null
          }
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="var(--chart-main)"
          strokeWidth={2}
          fill="url(#trend-fill)"
          activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)", fill: "var(--chart-main)" }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** A count per slot: bars, one per hour or night. */
export function CountBars({ data, name, liveAt }: { data: Point[]; name: string; liveAt?: string | null }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="8%">
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={24} interval="preserveStartEnd" />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={56} allowDecimals={false} />
        <Tooltip
          cursor={{ fill: "var(--panel)" }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TipCard title={(payload[0].payload as Point).label} rows={[{ color: "var(--chart-main)", label: name, value: String(payload[0].value) }]} />
            ) : null
          }
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {data.map((p) => (
            <Cell key={p.at} fill={p.at === liveAt ? "var(--chart-main)" : "var(--chart-ink)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Cash and card as two lines over the same axis. */
export function PaymentLines({
  data,
  format,
  compact,
  labels,
}: {
  data: Point[];
  format: (n: number) => string;
  compact: (n: number) => string;
  labels: { cash: string; card: string };
}) {
  const dot = (color: string) => ({ r: 5, strokeWidth: 2, stroke: "var(--card)", fill: color });
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={24} interval="preserveStartEnd" />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={compact} />
        <Tooltip
          cursor={{ stroke: "var(--foreground)", strokeOpacity: 0.25, strokeWidth: 1 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as Point;
            return (
              <TipCard
                title={p.label}
                rows={[
                  { color: "var(--chart-main)", label: labels.cash, value: format(p.cash ?? 0) },
                  { color: "var(--chart-ink)", label: labels.card, value: format(p.card ?? 0) },
                ]}
              />
            );
          }}
        />
        <Line type="monotone" dataKey="cash" stroke="var(--chart-main)" strokeWidth={2} dot={false} activeDot={dot("var(--chart-main)")} isAnimationActive={false} />
        <Line type="monotone" dataKey="card" stroke="var(--chart-ink)" strokeWidth={2} dot={false} activeDot={dot("var(--chart-ink)")} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Minutes from order to ready, per slot that had completed orders. */
export function CompletionLine({ data, unit }: { data: Point[]; unit: (n: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={24} interval="preserveStartEnd" />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={44} tickFormatter={(n) => `${n}′`} />
        <Tooltip
          cursor={{ stroke: "var(--foreground)", strokeOpacity: 0.25, strokeWidth: 1 }}
          content={({ active, payload }) =>
            active && payload?.length && payload[0].value != null ? (
              <TipCard title={(payload[0].payload as Point).label} rows={[{ color: "var(--chart-main)", label: "", value: unit(Number(payload[0].value)) }]} />
            ) : null
          }
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke="var(--chart-main)"
          strokeWidth={2}
          connectNulls
          dot={{ r: 4, strokeWidth: 2, stroke: "var(--card)", fill: "var(--chart-main)" }}
          activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)", fill: "var(--chart-main)" }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export interface Slice {
  id: string;
  name: string;
  value: number;
  color: string;
}

/** Share of the whole, with the total in the hole. */
export function ShareDonut({ slices, total, unit, active, onPick }: { slices: Slice[]; total: string; unit: string; active?: string | null; onPick?: (id: string) => void }) {
  return (
    <div className="relative size-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            innerRadius="64%"
            outerRadius="100%"
            paddingAngle={slices.length > 1 ? 1.5 : 0}
            stroke="var(--card)"
            strokeWidth={2}
            isAnimationActive={false}
            onClick={(d) => onPick?.((d as unknown as Slice).id)}
          >
            {slices.map((s) => (
              <Cell key={s.id} fill={s.color} className={cn("cursor-pointer outline-none", active && active !== s.id && "opacity-35")} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-heading text-2xl font-bold tabular">{total}</p>
          <p className="text-xs text-muted-foreground">{unit}</p>
        </div>
      </div>
    </div>
  );
}
