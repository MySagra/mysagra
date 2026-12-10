"use client";

import * as React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: string | null;
  optional?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={htmlFor} className="flex items-baseline gap-1.5 text-sm font-semibold">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">({optional})</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** A labelled on/off row: the label explains what "on" means. */
export function SwitchRow({
  label,
  description,
  control,
}: {
  label: string;
  description?: string;
  control: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-6 rounded-md border border-border px-4 py-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>}
      </span>
      <span className="pt-0.5">{control}</span>
    </label>
  );
}

const EMPTY = "__empty__";

type OptionEl = React.ReactElement<{ value?: string; children?: React.ReactNode; disabled?: boolean }>;

/**
 * Select styled like the inputs (shadcn/radix underneath). Takes the same props as a native
 * <select> with <option> children, so forms read `e.target.value` as usual.
 */
export function NativeSelect({
  id,
  value,
  onChange,
  disabled,
  className,
  children,
  "aria-label": ariaLabel,
}: {
  id?: string;
  value?: string;
  onChange?: (e: { target: { value: string } }) => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
  "aria-label"?: string;
}) {
  const options = React.Children.toArray(children)
    .filter((c): c is OptionEl => React.isValidElement(c))
    .map((o) => {
      const label = o.props.children;
      const v = o.props.value ?? (typeof label === "string" ? label : "");
      return { value: v === "" ? EMPTY : v, label, disabled: o.props.disabled };
    });
  return (
    <Select
      value={value === "" || value === undefined ? EMPTY : value}
      onValueChange={(v) => onChange?.({ target: { value: v === EMPTY ? "" : v } })}
      disabled={disabled}
    >
      <SelectTrigger id={id} aria-label={ariaLabel} className={cn("w-full", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-72">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
