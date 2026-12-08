"use client";

import { CheckIcon, MoonIcon } from "lucide-react";
import { Field } from "@/components/common/field";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/client";
import type { SagraSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

/*
 * Controls shared by the settings pages and the first-run setup, so a rule is
 * explained and picked the same way in both places.
 */

type Settings = SagraSettings["settings"];
export type FieldMode = Settings["orders"]["customer"];
type TableInput = Settings["orders"]["tableInputs"][number];
type Ordering = Settings["ordering"];

const FIELD_MODES = ["HIDDEN", "OPTIONAL", "REQUIRED"] as const;
const ORDERING_MODES = ["OPEN", "SCHEDULE", "CLOSED"] as const;

/** A cash-desk field: not asked, optional or required. */
export function FieldModeRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: FieldMode;
  onChange: (v: FieldMode) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm font-semibold">{label}</p>
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex rounded-full bg-panel p-1"
      >
        {FIELD_MODES.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={value === m}
            onClick={() => onChange(m)}
            className={cn(
              "h-8 rounded-full px-3.5 text-sm font-semibold transition-colors pointer-coarse:h-10",
              value === m
                ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.settings.fieldModes[m]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** How the table is written (number, free text or both) and the highest number. */
export function TableFields({
  inputs,
  maxTables,
  disabled,
  onChange,
}: {
  inputs: TableInput[];
  maxTables: number | null;
  /** The table isn't asked: shown, but off, so the layout doesn't jump. */
  disabled?: boolean;
  onChange: (v: {
    tableInputs?: TableInput[];
    maxTables?: number | null;
  }) => void;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const toggle = (v: TableInput) => {
    const has = inputs.includes(v);
    // At least one way to write the table
    if (has && inputs.length === 1) return;
    onChange({
      tableInputs: has ? inputs.filter((x) => x !== v) : [...inputs, v],
    });
  };
  const numbers = inputs.includes("NUMBER");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="grid content-start gap-2">
        <p className="text-sm font-semibold">{s.tableInputs}</p>
        <div className="flex gap-2">
          {(["NUMBER", "TEXT"] as const).map((v) => {
            const on = inputs.includes(v);
            return (
              <button
                key={v}
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={disabled}
                onClick={() => toggle(v)}
                className={cn(
                  "flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 pointer-coarse:h-11",
                  on
                    ? "border-foreground bg-foreground text-background"
                    : "border-border hover:border-foreground/40",
                )}
              >
                {on && <CheckIcon className="size-3.5" strokeWidth={3} />}
                {s.tableInputTypes[v]}
              </button>
            );
          })}
        </div>
      </div>
      {/* Only numbers have a highest value: kept in place, disabled, when the table is free text */}
      <Field
        label={s.maxTables}
        htmlFor="set-max"
        hint={s.maxTablesHint}
        optional={t.common.optional}
      >
        <Input
          id="set-max"
          inputMode="numeric"
          className="tabular"
          disabled={disabled || !numbers}
          value={numbers ? (maxTables ?? "") : ""}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            onChange({ maxTables: v ? Math.max(1, Number(v)) : null });
          }}
        />
      </Field>
    </div>
  );
}

/** When the customer app takes orders: always, on a schedule or never. */
export function OrderingPicker({
  value,
  onChange,
  disabled,
  columns,
}: {
  value: Ordering;
  onChange: (v: Ordering) => void;
  disabled?: boolean;
  /** The three modes side by side from sm, where height is short (the setup card). */
  columns?: boolean;
}) {
  const { t } = useI18n();
  const h = t.customerApp.hours;
  const schedule = value.mode === "SCHEDULE";
  const sameTime = schedule && value.opensAt === value.closesAt;
  const overnight = schedule && value.closesAt < value.opensAt;

  return (
    <div className="grid gap-5">
      <div
        role="radiogroup"
        aria-label={h.title}
        className={cn("grid gap-2", columns && "sm:grid-cols-3")}
      >
        {ORDERING_MODES.map((m) => {
          const on = value.mode === m;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onChange({ ...value, mode: m })}
              className={cn(
                "flex min-h-14 items-center gap-3.5 rounded-md border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed",
                columns &&
                  "sm:grid sm:grid-cols-[auto_1fr] sm:content-start sm:gap-x-2.5 sm:gap-y-1 sm:px-3.5",
                on
                  ? "border-foreground bg-yellow-soft"
                  : "border-border hover:border-foreground/40",
              )}
            >
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border",
                  on
                    ? "border-foreground bg-foreground text-background"
                    : "border-input",
                )}
              >
                {on && <CheckIcon className="size-3" strokeWidth={3} />}
              </span>
              {/* Columns: the radio and the name on one line, the hint below across the card */}
              <span className={cn(columns && "sm:contents")}>
                <span className="block font-heading text-sm font-bold">
                  {h.modes[m]}
                </span>
                <span
                  className={cn(
                    "block text-sm text-muted-foreground",
                    columns && "sm:col-span-2 sm:text-xs",
                  )}
                >
                  {h.modeHints[m]}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Only a schedule has opening and closing times */}
      {schedule && (
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-4 sm:max-w-sm">
            <Field label={h.opensAt} htmlFor="h-open">
              <Input
                id="h-open"
                type="time"
                value={value.opensAt}
                disabled={disabled}
                className="tabular"
                onChange={(e) =>
                  onChange({ ...value, opensAt: e.target.value })
                }
              />
            </Field>
            <Field label={h.closesAt} htmlFor="h-close">
              <Input
                id="h-close"
                type="time"
                value={value.closesAt}
                disabled={disabled}
                aria-invalid={sameTime}
                className="tabular"
                onChange={(e) =>
                  onChange({ ...value, closesAt: e.target.value })
                }
              />
            </Field>
          </div>
          {/* One line kept for the note, empty when there is nothing to say */}
          <p
            role={sameTime ? "alert" : undefined}
            className={cn(
              "flex min-h-5 items-center gap-2 text-sm",
              sameTime ? "text-danger" : "text-muted-foreground",
            )}
          >
            {sameTime ? (
              h.sameTime
            ) : overnight ? (
              <>
                <MoonIcon className="size-4" />
                {h.overnight}
              </>
            ) : null}
          </p>
        </div>
      )}
    </div>
  );
}

/** Same opening and closing time: the schedule would never open. */
export const orderingInvalid = (o: Ordering) =>
  o.mode === "SCHEDULE" && o.opensAt === o.closesAt;

/**
 * Code or progressive number: how an order is called. Each choice shows a sample of what the
 * customer sees, so the difference is read at a glance.
 */
export function CallPicker({
  numbers,
  onChange,
  label,
  showLabel = true,
  code,
  number,
}: {
  numbers: boolean;
  onChange: (v: boolean) => void;
  label: string;
  showLabel?: boolean;
  code: { label: string; hint: string };
  number: { label: string; hint: string };
}) {
  const options = [
    { value: false, ...code, sample: "K7Q" },
    { value: true, ...number, sample: "42" },
  ];
  return (
    <div className="grid gap-2">
      {showLabel && <p className="text-sm font-semibold">{label}</p>}
      <div
        role="radiogroup"
        aria-label={label}
        className="grid gap-2 sm:grid-cols-2"
      >
        {options.map((o) => {
          const on = numbers === o.value;
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={cn(
                "grid grid-cols-[auto_1fr] items-start gap-x-3.5 gap-y-1 rounded-md border px-4 py-3.5 text-left transition-colors disabled:cursor-not-allowed",
                on
                  ? "border-foreground bg-yellow-soft"
                  : "border-border hover:border-foreground/40",
              )}
            >
              <span
                className={cn(
                  "row-span-2 grid h-11 min-w-14 place-items-center rounded-sm px-2 font-heading text-xl font-bold tracking-wide tabular",
                  on ? "bg-foreground text-background" : "bg-panel",
                )}
              >
                {o.sample}
              </span>
              <span className="font-heading text-sm font-bold">{o.label}</span>
              <span className="text-xs text-muted-foreground">{o.hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
