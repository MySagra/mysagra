"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRightIcon, PrinterIcon } from "lucide-react";
import { useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Printer } from "@/lib/types";
import { cn } from "@/lib/utils";

const ORDER: Record<Printer["status"], number> = {
  ERROR: 0,
  OFFLINE: 1,
  ONLINE: 2,
};

/**
 * The printers at a glance: how many are online, offline or in error. The whole strip opens a
 * dialog with every printer; it turns red or orange, and says how many to check, when one is down.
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
  const l = t.live;
  const [open, setOpen] = useState(false);
  const count = (s: Printer["status"]) =>
    printers?.filter((p) => p.status === s).length ?? 0;
  const errors = count("ERROR");
  const offline = count("OFFLINE");
  const problems = errors + offline;

  const title = (
    <span className="flex items-center gap-2 font-heading text-lg font-bold">
      <PrinterIcon className="size-4.5 text-muted-foreground" />
      {l.printersTitle}
    </span>
  );
  const frame =
    "@container flex w-full flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border bg-card px-4 py-4 text-left sm:px-5";

  // Nothing to open: no printers, or their state did not load
  if (!printers || printers.length === 0)
    return (
      <section className={cn(frame, "border-border", className)}>
        {title}
        <p className="text-sm text-muted-foreground @xl:ml-auto">
          {printers ? l.printersNone : l.printersUnavailable}
        </p>
      </section>
    );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={cn(
          frame,
          "transition-colors",
          errors
            ? "border-danger/40 hover:border-danger/70"
            : offline
              ? "border-warning/40 hover:border-warning/70"
              : "border-border hover:bg-panel/50",
          className,
        )}
      >
        <span className="max-@xl:mr-auto">{title}</span>
        <span className="flex items-center gap-4 text-sm">
          <Count n={count("ONLINE")} label={l.printersOnline} tone="success" />
          <Count n={offline} label={l.printersOffline} tone="warning" />
          <Count n={errors} label={l.printersError} tone="danger" />
        </span>
        <span
          className={cn(
            "ml-auto flex items-center gap-1 text-sm font-semibold",
            errors ? "text-danger" : offline ? "text-warning" : "text-foreground",
          )}
        >
          {problems ? fill(l.printersCheck, { n: problems }) : l.printersShow}
          <ChevronRightIcon className="size-4" />
        </span>
      </button>
      <PrintersDialog open={open} onOpenChange={setOpen} printers={printers} />
    </>
  );
}

function PrintersDialog({
  open,
  onOpenChange,
  printers,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  printers: Printer[];
}) {
  const { t } = useI18n();
  const { can } = useSagra();
  const l = t.live;
  // Trouble first, then by name
  const sorted = [...printers].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name),
  );
  const base = "/manage/registers?tab=printers";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle>{l.printersTitle}</DialogTitle>
          <DialogDescription>{l.printersDialogBody}</DialogDescription>
        </DialogHeader>
        <ul className="grid max-h-[60svh] grid-cols-[minmax(0,1fr)] gap-1.5 overflow-x-hidden overflow-y-auto overscroll-contain p-3">
          {sorted.map((p) => (
            <li
              key={p.id}
              className={cn(
                "flex min-h-14 min-w-0 items-center gap-3 rounded-md border px-3 py-2",
                p.status === "ERROR"
                  ? "border-danger/35 bg-danger-soft"
                  : p.status === "OFFLINE"
                    ? "border-warning/35 bg-warning-soft"
                    : "border-border",
              )}
            >
              <PrinterIcon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-muted-foreground tabular">
                  {p.description || `${p.ip}:${p.port}`}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-xs font-semibold",
                  p.status === "ERROR"
                    ? "text-danger"
                    : p.status === "OFFLINE"
                      ? "text-warning"
                      : "text-success",
                )}
              >
                {t.registers.printer.statuses[p.status]}
              </span>
              {can.manage && (
                <Button asChild variant="ghost" size="sm" className="-mr-1 shrink-0">
                  <Link href={`${base}&id=${p.id}`} onClick={() => onOpenChange(false)}>
                    {l.printersOpen}
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ul>
        <DialogFooter className="m-0 rounded-b-lg border-t border-border px-5 py-3">
          {can.manage && (
            <Button asChild variant="ghost" className="sm:mr-auto">
              <Link href={base} onClick={() => onOpenChange(false)}>
                {l.printersManage}
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t.common.close}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
    <span className="flex items-center gap-1.5">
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
      <span
        className={cn(
          "font-heading font-bold tabular",
          n > 0 &&
            tone !== "success" &&
            (tone === "danger" ? "text-danger" : "text-warning"),
          n === 0 && "text-muted-foreground",
        )}
      >
        {n}
      </span>
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}
