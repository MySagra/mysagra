"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { BarChart3Icon, LockIcon } from "lucide-react";
import { toast } from "sonner";
import { generalClosure } from "@/actions/reports";
import { NativeSelect } from "@/components/common/field";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { CashRegister } from "@/lib/types";
import { cn } from "@/lib/utils";

export function EndOfNight({ registers }: { registers: CashRegister[] }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-labelledby="end-title"
      className="flex flex-col gap-4 rounded-lg border border-border bg-card px-4 py-4 sm:px-5 md:flex-row md:items-center"
    >
      <div className="md:mr-auto">
        <h2 id="end-title" className="text-lg">
          {t.live.endTitle}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{t.live.endHint}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {can.edit && (
          <Button asChild variant="outline">
            <Link href="/manage/reports">
              <BarChart3Icon />
              {t.live.report}
            </Link>
          </Button>
        )}
        {can.edit && (
          <Button variant="ink" onClick={() => setOpen(true)}>
            <LockIcon />
            {t.live.closure}
          </Button>
        )}
      </div>
      {can.edit && <ClosureDialog open={open} onOpenChange={setOpen} registers={registers} />}
    </section>
  );
}

function ClosureDialog({
  open,
  onOpenChange,
  registers,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  registers: CashRegister[];
}) {
  const { t } = useI18n();
  const [registerId, setRegisterId] = useState(registers[0]?.id ?? "");
  const [custom, setCustom] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const range = custom && from ? { from: new Date(from).toISOString(), to: to ? new Date(to).toISOString() : undefined } : undefined;
      const r = await generalClosure(registerId, range);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(fill(t.closure.done, { name: registers.find((x) => x.id === registerId)?.name ?? "" }));
      onOpenChange(false);
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.closure.title}</DialogTitle>
          <DialogDescription>{t.closure.body}</DialogDescription>
        </DialogHeader>

        {registers.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.closure.noRegisters}</p>
        ) : (
          <div className="grid gap-5">
            {/* A select, not a list: a sagra with many registers would stretch the dialog */}
            <div className="grid gap-2">
              <Label htmlFor="closure-register" className="text-sm font-semibold">
                {t.closure.cashRegister}
              </Label>
              <NativeSelect id="closure-register" value={registerId} onChange={(e) => setRegisterId(e.target.value)}>
                {registers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-semibold">{t.closure.range}</legend>
              <div className="flex rounded-sm bg-panel p-0.5">
                {[
                  { v: false, label: t.closure.rangeAll },
                  { v: true, label: t.closure.rangeCustom },
                ].map((o) => (
                  <button
                    key={String(o.v)}
                    type="button"
                    aria-pressed={custom === o.v}
                    onClick={() => setCustom(o.v)}
                    className={cn(
                      "h-9 flex-1 rounded-[6px] text-xs font-semibold transition-colors",
                      custom === o.v ? "bg-card ring-1 ring-border dark:bg-panel-strong" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {custom && (
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="closure-from">{t.closure.from}</Label>
                    <Input id="closure-from" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="closure-to">{t.closure.to}</Label>
                    <Input id="closure-to" type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} />
                  </div>
                </div>
              )}
            </fieldset>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button variant="ink" disabled={!registerId || pending || (custom && !from)} onClick={submit}>
            <LockIcon />
            {t.closure.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
