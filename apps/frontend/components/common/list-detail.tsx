"use client";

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
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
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
      <div className="max-h-[calc(100svh-14rem)] overflow-y-auto">{children}</div>
      {footer && <div className="border-t border-border p-2">{footer}</div>}
    </section>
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
