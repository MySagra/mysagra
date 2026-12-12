"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeftIcon, PlusIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * List on the left, detail on the right (from lg). On smaller screens one at a time:
 * the list, or the selected item with a back link.
 */
export function ListDetail({
  list,
  detail,
  hasSelection,
  backHref,
  listWidth = "lg:w-[22rem]",
}: {
  list: React.ReactNode;
  detail: React.ReactNode;
  hasSelection: boolean;
  backHref: string;
  listWidth?: string;
}) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[28rem] flex-col gap-4 lg:flex-row lg:items-start">
      <div className={cn("shrink-0 lg:sticky lg:top-20", listWidth, hasSelection && "max-lg:hidden")}>{list}</div>
      <div className={cn("min-w-0 flex-1", !hasSelection && "max-lg:hidden")}>
        {hasSelection && (
          <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 lg:hidden">
            <Link href={backHref} scroll={false}>
              <ArrowLeftIcon />
              {t.common.back}
            </Link>
          </Button>
        )}
        {detail}
      </div>
    </div>
  );
}

export function ListPanel({
  title,
  count,
  addHref,
  addLabel,
  search,
  onSearch,
  children,
  footer,
}: {
  title?: string;
  count?: number;
  addHref?: string;
  addLabel?: string;
  search?: string;
  onSearch?: (v: string) => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { t } = useI18n();
  const card = useFitToScreen();
  return (
    // The card never runs past the screen: header and search stay put, the rows scroll inside.
    // Its height is what is left below its top edge; on phones the floating nav takes the bottom.
    <section
      ref={card}
      className="flex max-h-[max(18rem,calc(100svh-var(--list-top,9rem)-5.5rem))] flex-col overflow-hidden rounded-lg border border-border bg-card lg:max-h-[max(18rem,calc(100svh-var(--list-top,5rem)-1rem))]"
    >
      {(title || addHref) && (
        <header className="flex items-center gap-2 border-b border-border px-4 py-3">
          {title && (
            <h2 className="mr-auto flex items-baseline gap-2 font-heading text-base font-bold">
              {title}
              {count !== undefined && <span className="font-sans text-xs font-medium text-muted-foreground tabular">{count}</span>}
            </h2>
          )}
          {addHref && (
            <Button asChild size="sm" variant="default">
              <Link href={addHref} scroll={false}>
                <PlusIcon />
                {addLabel ?? t.common.add}
              </Link>
            </Button>
          )}
        </header>
      )}
      {onSearch && (
        <div className="border-b border-border p-2">
          <label className="relative block">
            <span className="sr-only">{t.common.search}</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search ?? ""}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={t.common.search}
              className="h-9 w-full rounded-sm bg-panel pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:h-10"
            />
          </label>
        </div>
      )}
      <FadeScroll>{children}</FadeScroll>
      {footer && <div className="border-t border-border p-2">{footer}</div>}
    </section>
  );
}

/**
 * Keeps --list-top on the element at its distance from the top of the screen, so its height can
 * stop at the bottom edge. It shrinks to the sticky offset as the page scrolls up under it.
 */
function useFitToScreen() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      el.style.setProperty("--list-top", `${Math.max(0, el.getBoundingClientRect().top)}px`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return ref;
}

/**
 * The scrolling part of a list. A soft fade at the top or bottom edge says there is more that way,
 * and goes away once that end is reached.
 */
function FadeScroll({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ up: false, down: false });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => {
      const up = el.scrollTop > 1;
      const down = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      setMore((m) => (m.up === up && m.down === down ? m : { up, down }));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    // Rows open, close and arrive: the content's size changes without a scroll
    const ro = new ResizeObserver(update);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    const mo = new MutationObserver(() => {
      for (const child of Array.from(el.children)) ro.observe(child);
      update();
    });
    mo.observe(el, { childList: true });
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  const fade = "pointer-events-none absolute inset-x-0 z-10 h-10 transition-opacity duration-200 motion-reduce:transition-none";
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={box} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        {children}
      </div>
      <div aria-hidden className={cn(fade, "top-0 bg-linear-to-b from-card to-transparent", more.up ? "opacity-100" : "opacity-0")} />
      <div aria-hidden className={cn(fade, "bottom-0 bg-linear-to-t from-card to-transparent", more.down ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

export function ListRow({
  href,
  active,
  children,
  muted,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex min-h-12 items-center gap-3 border-b border-border px-4 py-2.5 text-sm transition-colors last:border-b-0",
        active ? "bg-yellow-soft font-semibold text-foreground" : "hover:bg-panel",
        muted && !active && "text-muted-foreground"
      )}
    >
      {children}
    </Link>
  );
}

export function ListEmpty({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-8 text-center text-sm text-muted-foreground">{children}</p>;
}
