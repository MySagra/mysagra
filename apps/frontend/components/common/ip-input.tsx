"use client";

import { useRef } from "react";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** "192.168.1" → ["192", "168", "1", ""]: always four parts, whatever was saved. */
const partsOf = (value: string) => {
  const parts = value.split(".").slice(0, 4);
  while (parts.length < 4) parts.push("");
  return parts;
};

/**
 * An IPv4 address as four boxes with the dots already in place, so the dots can't be missed or
 * doubled. Only digits go in, at most three per box; the cursor moves on after three digits, a
 * dot or a space, and back with Backspace on an empty box. Pasting a whole address fills all four.
 */
export function IpInput({
  id,
  value,
  onChange,
  invalid,
  disabled,
  autoFocus,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const { t } = useI18n();
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const parts = partsOf(value);

  const emit = (next: string[]) => onChange(next.join("."));
  const focus = (i: number, at: "start" | "end" | "all" = "all") => {
    const el = boxes.current[i];
    if (!el) return;
    el.focus();
    if (at === "all") el.select();
    else {
      const pos = at === "start" ? 0 : el.value.length;
      el.setSelectionRange(pos, pos);
    }
  };

  const type = (i: number, raw: string) => {
    // A full address typed or pasted into one box spreads over all four
    if (/^\s*\d{1,3}(\.\d{0,3}){1,3}\s*$/.test(raw)) {
      const pasted = partsOf(raw.trim());
      emit(pasted.map((p) => p.slice(0, 3)));
      focus(Math.min(raw.trim().split(".").length - 1, 3), "end");
      return;
    }
    const digits = raw.replace(/\D/g, "").slice(0, 3);
    const next = [...parts];
    next[i] = digits;
    emit(next);
    // Three digits, or two that can't take a third under 255, or a dot typed after the digits
    // (phone keyboards send it here, not as a key event): on to the next box
    const dot = /[.,\s]/.test(raw) && digits.length > 0;
    if (i < 3 && (dot || digits.length === 3 || (digits.length === 2 && Number(digits) > 25))) focus(i + 1);
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const caretAtStart = el.selectionStart === 0 && el.selectionEnd === 0;
    const caretAtEnd = el.selectionStart === el.value.length;
    if ([".", ",", " ", "Decimal"].includes(e.key) || e.code === "Period" || e.code === "NumpadDecimal") {
      e.preventDefault();
      if (i < 3 && el.value) focus(i + 1);
    } else if (e.key === "Backspace" && !el.value && i > 0) {
      e.preventDefault();
      focus(i - 1, "end");
    } else if (e.key === "ArrowLeft" && caretAtStart && i > 0) {
      e.preventDefault();
      focus(i - 1, "end");
    } else if (e.key === "ArrowRight" && caretAtEnd && i < 3) {
      e.preventDefault();
      focus(i + 1, "start");
    }
  };

  // "007" is saved as "7": the backend wants plain numbers
  const tidy = (i: number) => {
    const p = parts[i];
    if (p.length > 1 && p.startsWith("0")) {
      const next = [...parts];
      next[i] = String(Number(p));
      emit(next);
    }
  };

  // Four boxes of their own, the dots fixed between them. A box over 255 turns red by itself.
  return (
    <div role="group" className={cn("flex w-full min-w-0 items-center gap-1", disabled && "cursor-not-allowed opacity-50")}>
      {parts.map((p, i) => (
        <span key={i} className="flex min-w-0 flex-1 items-center gap-1">
          <input
            ref={(el) => {
              boxes.current[i] = el;
            }}
            id={i === 0 ? id : undefined}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label={fill(t.common.ipPart, { n: i + 1 })}
            aria-invalid={invalid || Number(p) > 255 || undefined}
            value={p}
            maxLength={3}
            placeholder={["192", "168", "1", "50"][i]}
            disabled={disabled}
            autoFocus={autoFocus && i === 0}
            onChange={(e) => type(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => tidy(i)}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (text.includes(".")) {
                e.preventDefault();
                type(i, text);
              }
            }}
            className={cn(
              "h-10 w-full min-w-[3.25rem] rounded-md border border-input bg-card px-1 text-center text-sm text-foreground tabular transition-[border-color,box-shadow] duration-150 outline-none pointer-coarse:h-11",
              "placeholder:text-muted-foreground/60",
              "focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
              "aria-invalid:border-danger aria-invalid:focus-visible:outline-danger disabled:cursor-not-allowed"
            )}
          />
          {i < 3 && (
            <span aria-hidden className="shrink-0 text-base font-bold text-muted-foreground">
              .
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
