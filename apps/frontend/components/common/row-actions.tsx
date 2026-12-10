"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

function arrayMove<T>(list: T[], from: number, to: number) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/**
 * Edit, reorder, delete: a row's quick actions behind three dots, so a tap on the row only opens it.
 * An action left out is not offered; with none, nothing is drawn.
 */
export function RowActions({
  name,
  onEdit,
  onReorder,
  onDelete,
  className,
}: {
  name: string;
  onEdit?: () => void;
  onReorder?: () => void;
  onDelete?: () => void;
  className?: string;
}) {
  const { t } = useI18n();
  if (!onEdit && !onReorder && !onDelete) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn("shrink-0 text-muted-foreground", className)}
          aria-label={fill(t.common.actionsFor, { name })}
        >
          <EllipsisVerticalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {onEdit && (
          <DropdownMenuItem className="h-10 px-2.5" onSelect={onEdit}>
            <PencilIcon />
            {t.common.edit}
          </DropdownMenuItem>
        )}
        {onReorder && (
          <DropdownMenuItem className="h-10 px-2.5" onSelect={onReorder}>
            <ArrowUpDownIcon />
            {t.common.reorder}
          </DropdownMenuItem>
        )}
        {onDelete && (
          <>
            {(onEdit || onReorder) && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant="destructive"
              className="h-10 px-2.5"
              onSelect={onDelete}
            >
              <Trash2Icon />
              {t.common.delete}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Reorder mode: the list with up and down arrows, saved once at "Done".
 * `onDone` gets the new order, or null when nothing moved.
 */
export function ReorderList<T extends { id: string }>({
  items,
  name,
  onDone,
}: {
  items: T[];
  name: (item: T) => string;
  onDone: (next: T[] | null) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(items);
  // The row just moved, and a counter so moving it again restarts its pulse
  const [moved, setMoved] = useState<{ id: string; n: number } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  // Where each row was before a move, read back after it to slide rows from there
  const before = useRef<Map<string, number> | null>(null);
  const move = (index: number, by: -1 | 1) => {
    const id = draft[index].id;
    before.current = new Map(
      [...(list.current?.querySelectorAll<HTMLElement>("[data-id]") ?? [])].map((el) => [el.dataset.id!, el.getBoundingClientRect().top]),
    );
    setDraft((d) => arrayMove(d, index, index + by));
    setMoved((m) => ({ id, n: (m?.n ?? 0) + 1 }));
  };

  // The two rows that swapped glide from their old place to the new one (FLIP)
  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (!from || !list.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const el of list.current.querySelectorAll<HTMLElement>("[data-id]")) {
      const dy = (from.get(el.dataset.id!) ?? 0) - el.getBoundingClientRect().top;
      if (!dy) continue;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
        duration: 320,
        easing: "cubic-bezier(0.2, 0, 0, 1)",
      });
    }
  }, [draft]);

  // A long list: keep the moved row on screen
  useEffect(() => {
    if (!moved) return;
    list.current
      ?.querySelector(`[data-id="${CSS.escape(moved.id)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [moved]);
  const done = () =>
    onDone(draft.every((x, i) => x.id === items[i]?.id) ? null : draft);

  return (
    <>
      <div className="flex items-center gap-3 border-b border-border bg-yellow-soft px-4 py-2.5">
        <p className="min-w-0 flex-1 text-xs">{t.common.reorderHint}</p>
        <Button size="sm" variant="ink" onClick={done}>
          {t.common.reorderDone}
        </Button>
      </div>
      <ul ref={list}>
        {draft.map((x, i) => (
          <li
            key={x.id}
            data-id={x.id}
            // Rows are opaque, and the moved one passes over its neighbour while they slide
            className={cn(
              "relative flex min-h-12 items-center gap-1 border-b border-border bg-card py-1 pr-2 pl-4 last:border-b-0",
              moved?.id === x.id && "z-10",
            )}
          >
            {moved?.id === x.id && (
              // Keyed on the counter: each move mounts it again, so the pulse plays every time
              <span key={moved.n} aria-hidden className="reorder-pulse pointer-events-none absolute inset-0" />
            )}
            <span className="w-6 shrink-0 text-xs text-muted-foreground tabular">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">
              {name(x)}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={i === 0}
              aria-label={fill(t.common.moveUp, { name: name(x) })}
              onClick={() => move(i, -1)}
            >
              <ArrowUpIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={i === draft.length - 1}
              aria-label={fill(t.common.moveDown, { name: name(x) })}
              onClick={() => move(i, 1)}
            >
              <ArrowDownIcon />
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
