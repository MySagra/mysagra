"use client";

import Link from "next/link";
import { ChevronRightIcon, PrinterIcon } from "lucide-react";
import { useSagra } from "@/components/shell/sagra-context";
import { useI18n } from "@/lib/i18n/client";
import type { Printer } from "@/lib/types";
import { cn } from "@/lib/utils";

const ORDER: Record<Printer["status"], number> = {
  ERROR: 0,
  OFFLINE: 1,
  ONLINE: 2,
};

/**
 * The printers at a glance: how many are online, offline or in error, and which ones need a look.
 * Refreshed by the live events when a printer changes state.
 */
export function PrintersStatus({
  printers,
  className,
}: {
  printers: Printer[] | null;
  className?: string;
}) {
  const { t } = useI18n();
  const { can } = useSagra();
  const l = t.live;
  const count = (s: Printer["status"]) =>
    printers?.filter((p) => p.status === s).length ?? 0;
  const problems = (printers ?? [])
    .filter((p) => p.status !== "ONLINE")
    .sort(
      (a, b) =>
        ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name),
    );

  const note =
    "basis-full text-sm text-muted-foreground @xl:ml-auto @xl:basis-auto";

  return (
    <section
      aria-labelledby="printers-title"
      className={cn(
        "@container flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border border-border bg-card px-4 py-4 sm:px-5",
        className,
      )}
    >
      <h2
        id="printers-title"
        className="flex items-center gap-2 text-lg max-@xl:mr-auto"
      >
        <PrinterIcon className="size-4.5 text-muted-foreground" />
        {l.printersTitle}
      </h2>
      {printers && printers.length > 0 && (
        <dl className="flex items-center gap-4 text-sm">
          <Count n={count("ONLINE")} label={l.printersOnline} tone="success" />
          <Count
            n={count("OFFLINE")}
            label={l.printersOffline}
            tone="warning"
          />
          <Count n={count("ERROR")} label={l.printersError} tone="danger" />
        </dl>
      )}

      {/* Narrow cards: a line of its own. Wide ones: one row, the detail pushed right */}
      {!printers ? (
        <p className={note}>{l.printersUnavailable}</p>
      ) : printers.length === 0 ? (
        <p className={note}>{l.printersNone}</p>
      ) : problems.length === 0 ? (
        <p className={note}>{l.printersAllOk}</p>
      ) : (
        <ul className="flex basis-full flex-wrap gap-1.5 @xl:ml-auto @xl:basis-auto @xl:justify-end">
          {problems.map((p) => (
            <li key={p.id}>
              <PrinterChip
                href={can.manage ? `/manage/registers?tab=printers&id=${p.id}` : null}
                className={cn(
                  "flex h-9 items-center gap-2 rounded-full border pr-2 pl-3 text-sm transition-colors pointer-coarse:h-10",
                  p.status === "ERROR"
                    ? "border-danger/35 bg-danger-soft hover:border-danger/60"
                    : "border-warning/35 bg-warning-soft hover:border-warning/60",
                  !can.manage && "pr-3",
                )}
              >
                <span className="max-w-[12rem] truncate font-semibold">
                  {p.name}
                </span>
                <span
                  className={cn(
                    "text-xs font-semibold",
                    p.status === "ERROR" ? "text-danger" : "text-warning",
                  )}
                >
                  {t.registers.printer.statuses[p.status]}
                </span>
                {can.manage && <ChevronRightIcon className="size-3.5 text-muted-foreground" />}
              </PrinterChip>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Count({
  n,
  label,
  tone,
}: {
  n: number;
  label: string;
  tone: "success" | "warning" | "danger";
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          n === 0
            ? "bg-panel-strong"
            : tone === "success"
              ? "bg-success"
              : tone === "warning"
                ? "bg-warning"
                : "bg-danger",
        )}
      />
      <dt className="order-last text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-heading font-bold tabular",
          n > 0 &&
            tone !== "success" &&
            (tone === "danger" ? "text-danger" : "text-warning"),
          n === 0 && "text-muted-foreground",
        )}
      >
        {n}
      </dd>
    </div>
  );
}

/** A printer with a problem: a way into its settings for whoever may change them. */
function PrinterChip({ href, className, children }: { href: string | null; className: string; children: React.ReactNode }) {
  if (href) return <Link href={href} className={className}>{children}</Link>;
  return <span className={className}>{children}</span>;
}
