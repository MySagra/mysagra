"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { BoldIcon, ItalicIcon, StrikethroughIcon, UnderlineIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/*
 * The light formatting the customer app understands, stored as markdown:
 * **bold**, *italic*, ~~strike~~, __underline__ and line breaks. Nothing else.
 */

/** Markdown to HTML. The text is escaped first, so only the four tags can come out of it. */
export function markdownToHtml(md: string): string {
  return md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, "<i>$1</i>")
    .replace(/~~(.+?)~~/g, "<s>$1</s>")
    .replace(/__(.+?)__/g, "<u>$1</u>")
    .replace(/\n/g, "<br>");
}

/** What the editor holds back to markdown. Any other tag keeps only its text. */
export function htmlToMarkdown(html: string): string {
  const div = document.createElement("div");
  div.innerHTML = html;
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replace(/ /g, " ");
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const el = node as HTMLElement;
    const inner = Array.from(el.childNodes).map(walk).join("");
    if (!inner.trim() && el.tagName !== "BR") return inner;
    switch (el.tagName) {
      case "B":
      case "STRONG":
        return `**${inner}**`;
      case "I":
      case "EM":
        return `*${inner}*`;
      case "S":
      case "STRIKE":
      case "DEL":
        return `~~${inner}~~`;
      case "U":
        return `__${inner}__`;
      case "BR":
        return "\n";
      case "DIV":
      case "P":
        return `${inner}\n`;
      default:
        return inner;
    }
  };
  return Array.from(div.childNodes).map(walk).join("").replace(/\n+$/, "");
}

/** Shows formatted text as the customer sees it. */
export function RichText({ text, className }: { text: string; className?: string }) {
  return (
    <span
      className={cn("[&_s]:line-through [&_u]:underline [&_u]:underline-offset-2", className)}
      // Safe: markdownToHtml escapes the text before adding its own four tags
      dangerouslySetInnerHTML={{ __html: markdownToHtml(text) }}
    />
  );
}

export type RichTextEditorHandle = { focus: () => void; clear: () => void };

const FORMATS = [
  { command: "bold", icon: BoldIcon, key: "b", label: "bold" },
  { command: "italic", icon: ItalicIcon, key: "i", label: "italic" },
  { command: "strikeThrough", icon: StrikethroughIcon, key: "d", label: "strike" },
  { command: "underline", icon: UnderlineIcon, key: "u", label: "underline" },
] as const;

/**
 * A one-box editor with a small toolbar: what you type is already formatted, no asterisks.
 * Enter submits, Shift+Enter starts a new line, Esc cancels.
 */
export const RichTextEditor = forwardRef<
  RichTextEditorHandle,
  {
    value: string;
    onChange: (markdown: string) => void;
    onSubmit?: () => void;
    onCancel?: () => void;
    placeholder?: string;
    disabled?: boolean;
    autoFocus?: boolean;
    "aria-label"?: string;
    className?: string;
  }
>(function RichTextEditor(
  { value, onChange, onSubmit, onCancel, placeholder, disabled, autoFocus, "aria-label": ariaLabel, className },
  ref,
) {
  const { t } = useI18n();
  const f = t.common.format;
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Record<string, boolean>>({});

  const focusEnd = useCallback(() => {
    const el = box.current;
    if (!el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, []);

  useImperativeHandle(ref, () => ({
    focus: focusEnd,
    clear: () => {
      if (box.current) box.current.innerHTML = "";
      onChange("");
    },
  }));

  // The content is written once: after that the editor owns it, React only reads it back
  useEffect(() => {
    if (box.current) box.current.innerHTML = markdownToHtml(value);
    // A menu that just closed hands focus back to its button: focus after it
    if (autoFocus) requestAnimationFrame(focusEnd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const readActive = useCallback(() => {
    if (!box.current?.contains(document.getSelection()?.anchorNode ?? null)) return;
    setActive(Object.fromEntries(FORMATS.map((x) => [x.command, document.queryCommandState(x.command)])));
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", readActive);
    return () => document.removeEventListener("selectionchange", readActive);
  }, [readActive]);

  const emit = () => box.current && onChange(htmlToMarkdown(box.current.innerHTML));

  const format = (command: string) => {
    box.current?.focus();
    document.execCommand(command);
    emit();
    readActive();
  };

  return (
    <div
      className={cn(
        "min-w-0 rounded-md border border-input bg-card transition-[border-color] focus-within:border-foreground focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring",
        disabled && "opacity-50",
        className,
      )}
    >
      <div className="flex items-center gap-0.5 border-b border-border px-1 py-1" role="toolbar" aria-label={f.toolbar}>
        {FORMATS.map(({ command, icon: Icon, key, label }) => (
          <button
            key={command}
            type="button"
            disabled={disabled}
            // Pointer down, not click: the text keeps its selection, also on touch screens
            onPointerDown={(e) => {
              e.preventDefault();
              format(command);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                format(command);
              }
            }}
            aria-label={f[label]}
            aria-pressed={!!active[command]}
            title={`${f[label]} (Ctrl+${key.toUpperCase()})`}
            className={cn(
              "grid size-7 place-items-center rounded-sm transition-colors pointer-coarse:size-9",
              active[command] ? "bg-yellow-soft text-foreground" : "text-muted-foreground hover:bg-panel hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
          </button>
        ))}
      </div>
      <div className="relative">
        <div
          ref={box}
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel}
          contentEditable={!disabled}
          suppressContentEditableWarning
          onInput={emit}
          onPaste={(e) => {
            // Only text: formatting pasted from elsewhere can't be represented
            e.preventDefault();
            document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && onSubmit) {
              e.preventDefault();
              onSubmit();
              return;
            }
            if (e.key === "Escape" && onCancel) {
              e.preventDefault();
              onCancel();
              return;
            }
            if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
            const hit = FORMATS.find((x) => x.key === e.key.toLowerCase());
            if (!hit) return;
            e.preventDefault();
            format(hit.command);
          }}
          className="min-h-10 px-3 py-2 text-sm leading-relaxed outline-none [&_s]:line-through [&_u]:underline"
        />
        {!value && placeholder && (
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 truncate px-3 py-2 text-sm leading-relaxed text-muted-foreground select-none pointer-coarse:text-base">
            {placeholder}
          </span>
        )}
      </div>
    </div>
  );
});

/** The text without its marks, for names in menus, dialogs and screen readers. */
export function plainText(md: string): string {
  return md
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, "$1")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/__(.+?)__/g, "$1");
}
