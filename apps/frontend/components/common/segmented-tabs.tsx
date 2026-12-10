"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

/** Sub-sections of a page as a segmented control; each tab is a URL so it survives reloads. */
export function SegmentedTabs({
  items,
  active,
  label,
  className,
}: {
  items: { id: string; label: string; href: string; count?: number }[];
  active: string;
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("inline-flex max-w-full overflow-x-auto rounded-sm bg-panel p-0.5", className)}>
      {items.map((item) => {
        const on = item.id === active;
        return (
          <Link
            key={item.id}
            href={item.href}
            scroll={false}
            aria-current={on ? "page" : undefined}
            // Every tab the same width from sm, on every page: switching section never moves the control
            className={cn(
              "flex h-9 shrink-0 items-center justify-center rounded-[6px] px-4 text-sm font-semibold whitespace-nowrap transition-colors pointer-coarse:h-10 sm:w-36",
              on ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {/* Label and count share a baseline: centred, the smaller count would float high */}
            <span className="flex items-baseline gap-2">
              {item.label}
              {item.count !== undefined && (
                <span className={cn("text-xs tabular", on ? "text-muted-foreground" : "")}>{item.count}</span>
              )}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
