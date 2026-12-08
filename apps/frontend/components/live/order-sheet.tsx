"use client";

import { useEffect, useState, useTransition } from "react";
import { BanIcon, CheckCheckIcon, ChevronDownIcon, LoaderIcon, PrinterIcon, StickyNoteIcon } from "lucide-react";
import { toast } from "sonner";
import { getOrder, reprintOrder, setOrderStatus } from "@/actions/orders";
import { useFormat } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { OrderDetail } from "@/lib/types";
import { cn } from "@/lib/utils";
import { OrderStatusBadge } from "./order-status";

export function OrderSheet({ orderId, onClose }: { orderId: string | null; onClose: () => void }) {
  const { t } = useI18n();
  const [loaded, setLoaded] = useState<{ id: string; order: OrderDetail | null; error: boolean } | null>(null);
  const current = loaded && loaded.id === orderId ? loaded : null;
  const order = current?.order ?? null;
  const error = current?.error ?? false;
  const setOrder = (o: OrderDetail) => orderId && setLoaded({ id: orderId, order: o, error: false });

  useEffect(() => {
    if (!orderId) return;
    let alive = true;
    getOrder(orderId).then((r) => {
      if (!alive) return;
      setLoaded({ id: orderId, order: r.ok ? r.data : null, error: !r.ok });
    });
    return () => {
      alive = false;
    };
  }, [orderId]);

  return (
    <Sheet open={!!orderId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {error ? (
          <>
            <SheetHeader className="border-b border-border p-5">
              <SheetTitle>{t.order.loadError}</SheetTitle>
            </SheetHeader>
          </>
        ) : !order ? (
          <div className="grid gap-4 p-5">
            <SheetTitle className="sr-only">{t.common.loading}</SheetTitle>
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="mt-4 h-40 w-full" />
          </div>
        ) : (
          <OrderBody order={order} onChanged={(o) => setOrder(o)} onClose={onClose} />
        )}
      </SheetContent>
    </Sheet>
  );
}

/** How long a cancel can be taken back before it reaches the cash desks and the printers. */
const CANCEL_UNDO_MS = 5000;

function OrderBody({
  order,
  onChanged,
  onClose,
}: {
  order: OrderDetail;
  onChanged: (o: OrderDetail) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const fmt = useFormat();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const reprint = (params: { orderItems?: string[]; reprintReceipt: boolean }) =>
    start(async () => {
      const r = await reprintOrder(order.id, params);
      if (r.ok) {
        toast.success(t.order.reprinted);
        setSelected(new Set());
      } else toast.error(r.error);
    });

  /** Forward or back: a picked-up order can be reopened, a ready one sent back to the kitchen. */
  const setStatus = (status: StepStatus) =>
    start(async () => {
      const r = await setOrderStatus(order.id, status);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      const code = order.displayCode;
      toast.success(
        status === "PICKED_UP"
          ? fill(t.order.pickedUp, { code })
          : fill(t.order.statusChanged, { code, status: t.order.steps[status === "COMPLETED" ? "ready" : "confirmed"] }),
      );
      // Read it back: the backend clears the ready time going back to Confermato and stamps it at Pronto
      const fresh = await getOrder(order.id);
      onChanged(fresh.ok ? fresh.data : { ...order, status });
    });

  /**
   * Cancelling is held back while its toast is on screen, with a "Ripristina" to take it back.
   * Only when the toast goes away is it sent: the backend prints the cancellation slip
   * at that moment, so an undone cancel never prints anything.
   */
  const cancel = () => {
    const { id, displayCode: code } = order;
    let state: "waiting" | "undone" | "sent" = "waiting";
    const send = async () => {
      if (state !== "waiting") return;
      state = "sent";
      const r = await setOrderStatus(id, "CANCELLED");
      if (!r.ok) toast.error(r.error);
    };
    onClose();
    toast.success(fill(t.order.cancelled, { code }), {
      duration: CANCEL_UNDO_MS,
      action: {
        label: t.order.undoCancel,
        onClick: () => {
          state = "undone";
          toast.success(fill(t.order.cancelUndone, { code }));
        },
      },
      onAutoClose: send,
      onDismiss: send,
    });
  };

  const items = order.categorizedItems.flatMap((g) => g.items);
  const allItemIds = items.map((i) => i.id);
  const pieces = items.reduce((n, i) => n + i.quantity, 0);
  const closed = order.status === "CANCELLED" || order.status === "PICKED_UP";
  const manual = Number(order.manualDiscount ?? 0);
  const campaign = Number(order.campaignDiscount ?? 0);

  return (
    <>
      <SheetHeader className="gap-0 border-b border-border p-5 pr-14">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <SheetTitle className="font-heading text-4xl leading-none font-bold tracking-wide tabular">{order.displayCode}</SheetTitle>
              <OrderStatusBadge status={order.status} />
            </div>
            <SheetDescription className="mt-2 tabular">
              {[order.ticketNumber != null && fill(t.order.ticket, { n: order.ticketNumber }), items.length > 0 && [items.length === 1 ? t.order.dishOne : fill(t.order.dishes, { n: items.length }), pieces === 1 ? t.order.pieceOne : fill(t.order.pieces, { n: pieces })].join(" · ")]
                .filter(Boolean)
                .join(" · ")}
            </SheetDescription>
          </div>
          <p className={cn("shrink-0 text-right font-heading text-3xl leading-none font-bold tabular", order.status === "CANCELLED" && "text-muted-foreground line-through")}>
            {fmt.money(order.total)}
          </p>
        </div>
        <Timeline order={order} disabled={pending} onStep={setStatus} />
      </SheetHeader>

      <div className="flex-1 overflow-y-auto">
        <dl className="grid grid-cols-3 border-b border-border text-sm">
          <Fact label={t.order.customer} value={order.customer || "—"} />
          <Fact label={t.order.table} value={order.table || "—"} />
          <Fact label={t.order.payment} value={order.paymentMethod ? t.live.payment[order.paymentMethod] : "—"} />
        </dl>

        <div className="grid gap-4 px-5 py-5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-heading text-base font-bold">{t.order.items}</h3>
            {!closed && <span className="text-xs text-muted-foreground">{selected.size ? fill(t.order.selected, { n: selected.size }) : t.order.selectItemsHint}</span>}
          </div>
          {items.length === 0 && <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">{t.order.noItems}</p>}
          {order.categorizedItems.map((group) => (
            <section key={group.category.id} className="overflow-hidden rounded-md border border-border">
              <h4 className="flex items-center justify-between bg-panel px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                <span className="truncate">{group.category.name}</span>
                <span className="tabular">{group.items.reduce((n, i) => n + i.quantity, 0)}</span>
              </h4>
              <ul>
                {group.items.map((item) => {
                  const on = selected.has(item.id);
                  const row = (
                    <>
                      <span className={cn("grid h-7 min-w-8 shrink-0 place-items-center rounded-sm px-1.5 text-sm font-bold tabular", on ? "bg-yellow" : "bg-yellow-soft")}>
                        {item.quantity}×
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{item.food.name}</span>
                        {item.quantity > 1 && <span className="block text-xs text-muted-foreground tabular">{fill(t.order.each, { price: fmt.money(Number(item.unitPrice) + Number(item.unitSurcharge ?? 0)) })}</span>}
                        {item.notes && (
                          <span className="mt-1 flex items-start gap-1.5 rounded-sm bg-warning-soft px-2 py-1 text-xs font-medium text-warning">
                            <StickyNoteIcon className="mt-px size-3.5 shrink-0" />
                            {item.notes}
                          </span>
                        )}
                      </span>
                      <span className="pt-1 text-sm font-semibold tabular">{fmt.money(item.total)}</span>
                    </>
                  );
                  return (
                    <li key={item.id} className="border-t border-border first:border-t-0">
                      {closed ? (
                        <div className="flex items-start gap-3 px-3 py-2.5">{row}</div>
                      ) : (
                        <label className={cn("flex cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors", on ? "bg-yellow-soft" : "hover:bg-panel/60")}>
                          <Checkbox checked={on} onCheckedChange={() => toggle(item.id)} className="mt-1.5" aria-label={item.food.name} />
                          {row}
                        </label>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <dl className="mx-5 mb-5 grid gap-1.5 rounded-md bg-panel px-4 py-3.5 text-sm tabular">
          <Row label={t.order.subtotal} value={fmt.money(order.subTotal)} />
          {campaign > 0 && <Row label={t.order.campaignDiscount} value={`− ${fmt.money(campaign)}`} />}
          {manual > 0 && <Row label={t.order.manualDiscount} value={`− ${fmt.money(manual)}`} />}
          {campaign === 0 && manual === 0 && Number(order.discount) > 0 && <Row label={t.order.discount} value={`− ${fmt.money(order.discount)}`} />}
          {Number(order.surcharge) > 0 && <Row label={t.order.surcharge} value={fmt.money(order.surcharge)} />}
          <div className="mt-1.5 flex justify-between border-t border-border pt-2.5 font-heading text-lg font-bold">
            <dt>{t.order.total}</dt>
            <dd>{fmt.money(order.total)}</dd>
          </div>
        </dl>
      </div>

      {!closed && (
        <div className="grid gap-2 border-t border-border bg-background p-4">
          {selected.size > 0 ? (
            <div className="flex gap-2">
              <Button className="flex-1" disabled={pending} onClick={() => reprint({ orderItems: [...selected], reprintReceipt: false })}>
                {pending ? <LoaderIcon className="animate-spin" /> : <PrinterIcon />}
                {t.order.reprintItems} ({selected.size})
              </Button>
              <Button variant="ghost" onClick={() => setSelected(new Set())}>
                {t.order.clearSelection}
              </Button>
            </div>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button disabled={pending} className="w-full">
                  {pending ? <LoaderIcon className="animate-spin" /> : <PrinterIcon />}
                  {t.order.reprint}
                  <ChevronDownIcon className="ml-auto" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width)">
                <DropdownMenuLabel className="text-xs text-muted-foreground">{t.order.reprintMenu}</DropdownMenuLabel>
                <ReprintItem title={t.order.reprintAll} hint={t.order.reprintAllHint} onSelect={() => reprint({ orderItems: allItemIds, reprintReceipt: true })} />
                <ReprintItem title={t.order.reprintKitchen} hint={t.order.reprintKitchenHint} onSelect={() => reprint({ orderItems: allItemIds, reprintReceipt: false })} />
                <ReprintItem title={t.order.reprintReceipt} hint={t.order.reprintReceiptHint} onSelect={() => reprint({ reprintReceipt: true })} />
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={pending} onClick={() => setStatus("PICKED_UP")}>
              <CheckCheckIcon />
              {t.order.markPickedUp}
            </Button>
            <Button variant="ghost" className="text-danger hover:bg-danger-soft hover:text-danger" disabled={pending} onClick={cancel}>
              <BanIcon />
              {t.order.cancelOrder}
            </Button>
          </div>
        </div>
      )}

    </>
  );
}

type StepStatus = "CONFIRMED" | "COMPLETED" | "PICKED_UP";

/**
 * The order's path. Once confirmed, its steps are buttons: tap one to move the order there,
 * forward or back (a ready order sent back to the kitchen, a picked-up one reopened).
 */
function Timeline({
  order,
  disabled,
  onStep,
}: {
  order: OrderDetail;
  disabled: boolean;
  onStep: (status: StepStatus) => void;
}) {
  const { t } = useI18n();
  const fmt = useFormat();
  const s = t.order.steps;
  const cancelled = order.status === "CANCELLED";
  const movable = !cancelled && order.status !== "PENDING";
  const ready = order.status === "COMPLETED" || order.status === "PICKED_UP";
  const steps: { label: string; time?: string | null; done: boolean; danger?: boolean; to?: StepStatus }[] = [
    { label: s.created, time: order.createdAt, done: true },
    { label: s.confirmed, time: order.confirmedAt, done: !!order.confirmedAt || order.status !== "PENDING", to: "CONFIRMED" },
    cancelled
      ? { label: s.cancelled, done: true, danger: true }
      : { label: s.ready, time: ready ? order.completedAt : null, done: ready, to: "COMPLETED" },
    ...(cancelled ? [] : [{ label: s.pickedUp, done: order.status === "PICKED_UP", to: "PICKED_UP" as const }]),
  ];
  return (
    <ol className="mt-5 grid grid-flow-col auto-cols-fr" aria-label={t.order.stepsLabel}>
      {steps.map((step, i) => {
        const current = step.to === order.status;
        const dot = (
          <>
            <span
              className={cn(
                "size-3 rounded-full border-2 transition-transform",
                step.danger ? "border-danger bg-danger" : step.done ? "border-yellow bg-yellow" : "border-input bg-background",
                current && "ring-4 ring-yellow/30",
              )}
            />
            <span className={cn("mt-1.5 max-w-full truncate text-xs font-semibold", !step.done && "text-muted-foreground")}>{step.label}</span>
            <span className="text-xs text-muted-foreground tabular">{step.time ? fmt.time(step.time) : " "}</span>
          </>
        );
        return (
          <li key={step.label} className="relative min-w-0" aria-current={current ? "step" : undefined}>
            {i > 0 && (
              <span
                aria-hidden
                className={cn("absolute top-[5px] right-[calc(50%+12px)] left-[calc(-50%+12px)] h-0.5 rounded-full", step.done ? "bg-yellow" : "bg-border")}
              />
            )}
            {movable && step.to && !current ? (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onStep(step.to!)}
                title={fill(t.order.moveTo, { status: step.label })}
                className="group relative mx-auto flex w-full max-w-28 cursor-pointer flex-col items-center rounded-sm text-center outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait [&>span:first-child]:group-hover:scale-125 [&>span:nth-child(2)]:group-hover:underline [&>span:nth-child(2)]:underline-offset-2"
              >
                {dot}
              </button>
            ) : (
              <span className="relative flex flex-col items-center text-center">{dot}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function ReprintItem({ title, hint, onSelect }: { title: string; hint: string; onSelect: () => void }) {
  return (
    <DropdownMenuItem onSelect={onSelect} className="flex-col items-start gap-0 py-2">
      <span className="font-semibold">{title}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </DropdownMenuItem>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border-r border-border px-5 py-3.5 last:border-r-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold break-words">{value}</dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
