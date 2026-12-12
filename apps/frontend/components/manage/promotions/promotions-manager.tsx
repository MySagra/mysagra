"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, DownloadIcon, FileTextIcon, PrinterIcon, TicketPercentIcon } from "lucide-react";
import { toast } from "sonner";
import { DISCOUNT_CODES_MAX_BATCH } from "@mysagra/schemas";
import { createCampaign, getCampaignValidCodes, getCampaignWithCodes, printCampaignCodes, updateCampaign } from "@/actions/promotions";
import { DetailCard, DetailPlaceholder, FormSection } from "@/components/common/detail-card";
import { Field, SwitchRow } from "@/components/common/field";
import { ListDetail, ListEmpty, ListPanel, ListRow } from "@/components/common/list-detail";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { AddButton } from "@/components/manage/kitchen/kitchen-manager";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { fromLocalInput, toLocalInput } from "@/lib/datetime-input";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { DiscountCampaign, DiscountCampaignWithCodes, Printer } from "@/lib/types";

type DiscountCode = NonNullable<DiscountCampaignWithCodes["codes"]>[number];
import { cn } from "@/lib/utils";

const BASE = "/manage/promotions";

type State = "active" | "inactive" | "expired" | "upcoming";
function stateOf(c: DiscountCampaign): State {
  const now = Date.now();
  if (!c.active) return "inactive";
  if (c.validTo && new Date(c.validTo).getTime() < now) return "expired";
  if (c.validFrom && new Date(c.validFrom).getTime() > now) return "upcoming";
  return "active";
}

export function PromotionsManager({
  campaigns,
  printers,
  selected,
  codes,
}: {
  campaigns: DiscountCampaign[];
  printers: Printer[];
  selected: string | null;
  codes: DiscountCode[];
}) {
  const { t } = useI18n();
  const p = t.promotions;
  const current = campaigns.find((c) => c.id === selected) ?? null;
  const discount = useDiscountLabel();

  return (
    <PageBody>
      <PageHeader title={p.title} description={p.subtitle} />
      <div className="mt-6">
        <ListDetail
          hasSelection={!!selected}
          backHref={BASE}
          list={
            <ListPanel title={p.list} count={campaigns.length} addHref={`${BASE}?id=new`} addLabel={p.new}>
              {campaigns.length === 0 ? (
                <ListEmpty>{p.none}</ListEmpty>
              ) : (
                campaigns.map((c) => {
                  const st = stateOf(c);
                  return (
                    <ListRow key={c.id} href={`${BASE}?id=${c.id}`} active={c.id === selected} muted={st !== "active"}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{c.name}</span>
                        <span className="block text-xs font-normal text-muted-foreground tabular">
                          {discount(c)} · {p.types[c.type].toLowerCase()} · {fill(p.redeemed, { used: c.redeemedCount, total: c.codesCount })}
                        </span>
                      </span>
                      {st !== "active" && <StateBadge state={st} />}
                    </ListRow>
                  );
                })
              )}
            </ListPanel>
          }
          detail={
            selected === "new" ? (
              <CreateCampaign />
            ) : current ? (
              <CampaignEditor key={current.id} campaign={current} printers={printers} codes={codes} />
            ) : (
              <DetailPlaceholder
                icon={<TicketPercentIcon className="size-5" />}
                title={p.pick}
                body={campaigns.length ? p.pickBody : p.none}
                action={<AddButton href={`${BASE}?id=new`} label={p.new} />}
              />
            )
          }
        />
      </div>
    </PageBody>
  );
}

function useDiscountLabel() {
  const fmt = useFormat();
  // The amount as it is (no minus sign): the campaign type says how it applies
  return (c: Pick<DiscountCampaign, "type" | "value">) => (c.type === "PERCENT" ? `${Number(c.value)}%` : fmt.money(c.value));
}

function StateBadge({ state }: { state: State }) {
  const { t } = useI18n();
  const p = t.promotions;
  if (state === "inactive") return <Badge variant="muted">{p.inactive}</Badge>;
  if (state === "expired") return <Badge variant="danger">{p.expired}</Badge>;
  if (state === "upcoming") return <Badge variant="warning">{p.upcoming}</Badge>;
  return <Badge variant="success">{p.active}</Badge>;
}

type Common = { name: string; description: string; validFrom: string; validTo: string; active: boolean };

type CommonProps = { form: Common; set: <K extends keyof Common>(k: K, v: Common[K]) => void; errors: { name?: string; validTo?: string } };

/** Name and description: what the campaign is, asked first. */
function NameFields({ form, set, errors }: CommonProps) {
  const { t } = useI18n();
  const p = t.promotions;
  return (
    <div className="grid gap-4">
      <Field label={p.name} htmlFor="pc-name" error={errors.name}>
        <Input id="pc-name" value={form.name} maxLength={100} placeholder={p.namePlaceholder} onChange={(e) => set("name", e.target.value)} />
      </Field>
      <Field label={p.description} htmlFor="pc-desc" optional={t.common.optional}>
        <Textarea id="pc-desc" rows={2} maxLength={250} value={form.description} onChange={(e) => set("description", e.target.value)} />
      </Field>
    </div>
  );
}

/** When the codes work, and the switch to pause them. */
function ValidityFields({ form, set, errors }: CommonProps) {
  const { t } = useI18n();
  const p = t.promotions;
  return (
    <>
      <FormSection description={p.validityHint}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={p.validFrom} htmlFor="pc-from" optional={t.common.optional}>
            <Input id="pc-from" type="datetime-local" value={form.validFrom} className="tabular" onChange={(e) => set("validFrom", e.target.value)} />
          </Field>
          <Field label={p.validTo} htmlFor="pc-to" optional={t.common.optional} error={errors.validTo}>
            <Input id="pc-to" type="datetime-local" value={form.validTo} className="tabular" onChange={(e) => set("validTo", e.target.value)} />
          </Field>
        </div>
      </FormSection>
      <SwitchRow label={p.active} description={p.activeHint} control={<Switch checked={form.active} onCheckedChange={(v) => set("active", v)} />} />
    </>
  );
}

function checkCommon(form: Common, t: ReturnType<typeof useI18n>["t"]) {
  const e: { name?: string; validTo?: string } = {};
  if (!form.name.trim()) e.name = t.common.required;
  if (form.validFrom && form.validTo && form.validFrom >= form.validTo) e.validTo = t.promotions.datesOrder;
  return e;
}

const commonPayload = (form: Common) => ({
  name: form.name.trim(),
  description: form.description.trim() || null,
  validFrom: fromLocalInput(form.validFrom),
  validTo: fromLocalInput(form.validTo),
  active: form.active,
});

function CreateCampaign() {
  const { t } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const p = t.promotions;
  const [form, setForm] = useState<Common>({ name: "", description: "", validFrom: "", validTo: "", active: true });
  const [type, setType] = useState<"FIXED" | "PERCENT">("FIXED");
  const [value, setValue] = useState("");
  const [quantity, setQuantity] = useState("50");
  const [errors, setErrors] = useState<{ name?: string; validTo?: string; value?: string; quantity?: string }>({});
  const set = <K extends keyof Common>(k: K, v: Common[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    const e: typeof errors = checkCommon(form, t);
    const v = Number(value.replace(",", "."));
    if (!(v > 0)) e.value = p.valueInvalid;
    else if (type === "PERCENT" && v > 100) e.value = p.percentMax;
    const q = Number(quantity);
    if (!Number.isInteger(q) || q < 1 || q > DISCOUNT_CODES_MAX_BATCH) e.quantity = fill(p.quantityHint, { max: DISCOUNT_CODES_MAX_BATCH });
    setErrors(e);
    if (Object.keys(e).length) return;
    run(
      () =>
        createCampaign({
          ...commonPayload(form),
          validFrom: form.validFrom ? new Date(form.validFrom) : null,
          validTo: form.validTo ? new Date(form.validTo) : null,
          type,
          value: v,
          codesQuantity: q,
        }),
      fill(p.created, { n: q }),
      (c) => router.replace(`${BASE}?id=${c.id}`, { scroll: false })
    );
  };

  return (
    <DetailCard
      title={p.createTitle}
      footer={
        <Button onClick={save} disabled={pending}>
          {pending ? t.common.saving : t.common.create}
        </Button>
      }
    >
      <NameFields form={form} set={set} errors={errors} />
      <FormSection title={p.discount}>
        <div className="grid gap-4 sm:grid-cols-[auto_1fr_10rem] sm:items-end">
          {/* Two equal halves: full width on phones, as wide as the longer label from sm */}
          <div role="radiogroup" aria-label={p.discount} className="grid h-10 grid-cols-2 rounded-full bg-panel p-1 pointer-coarse:h-11">
            {(["FIXED", "PERCENT"] as const).map((ty) => (
              <button
                key={ty}
                type="button"
                role="radio"
                aria-checked={type === ty}
                onClick={() => setType(ty)}
                className={cn(
                  "rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors",
                  type === ty ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {p.types[ty]}
              </button>
            ))}
          </div>
          <Field label={p.value} htmlFor="pc-value" error={errors.value}>
            <div className="relative">
              <Input id="pc-value" inputMode="decimal" value={value} className="pr-10 tabular" onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ""))} />
              <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-muted-foreground">{type === "PERCENT" ? "%" : "€"}</span>
            </div>
          </Field>
          <Field label={p.quantity} htmlFor="pc-qty" error={errors.quantity}>
            <Input id="pc-qty" inputMode="numeric" value={quantity} className="tabular" onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))} />
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">{fill(p.quantityHint, { max: DISCOUNT_CODES_MAX_BATCH })}</p>
      </FormSection>
      <ValidityFields form={form} set={set} errors={errors} />
    </DetailCard>
  );
}

function CampaignEditor({ campaign, printers, codes }: { campaign: DiscountCampaign; printers: Printer[]; codes: DiscountCode[] }) {
  const { t, locale } = useI18n();
  const { sagraName, settings } = useSagra();
  const { pending, run } = useAction();
  const p = t.promotions;
  const discount = useDiscountLabel();
  const initial: Common = {
    name: campaign.name,
    description: campaign.description ?? "",
    validFrom: toLocalInput(campaign.validFrom),
    validTo: toLocalInput(campaign.validTo),
    active: campaign.active,
  };
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<{ name?: string; validTo?: string }>({});
  // The dialog starts on the first printer that is online, and remembers the last one used
  const [printerId, setPrinterId] = useState(
    (printers.find((pr) => pr.status === "ONLINE") ?? printers[0])?.id ?? ""
  );
  const [printOpen, setPrintOpen] = useState(false);
  const [exporting, startExport] = useTransition();
  // Codes are valid only while the saved campaign is on and within its dates: otherwise nothing to print
  const state = stateOf(campaign);
  const printable = state === "active";
  const [blockedOpen, setBlockedOpen] = useState(false);
  const freeCodes = codes.filter((c) => !c.orderId && !c.redeemAt).length;
  /** Print and PDF stay clickable when blocked, so a click can say why instead of doing nothing. */
  const guard = (action: () => void) => () => {
    if (!printable) return setBlockedOpen(true);
    if (freeCodes === 0) return void toast.error(p.noValidCodes);
    action();
  };
  const blockedClass = !printable && "cursor-not-allowed opacity-50";
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = <K extends keyof Common>(k: K, v: Common[K]) => setForm((f) => ({ ...f, [k]: v }));
  const used = campaign.codesCount ? campaign.redeemedCount / campaign.codesCount : 0;

  const save = () => {
    const e = checkCommon(form, t);
    setErrors(e);
    if (Object.keys(e).length) return;
    const c = commonPayload(form);
    run(
      () => updateCampaign(campaign.id, { ...c, validFrom: c.validFrom ? new Date(c.validFrom) : null, validTo: c.validTo ? new Date(c.validTo) : null }),
      p.saved
    );
  };

  const exportPdf = () =>
    startExport(async () => {
      const r = await getCampaignValidCodes(campaign.id);
      if (!r.ok) return void toast.error(r.error);
      const valid = r.data.codes ?? [];
      if (valid.length === 0) return void toast.error(p.noValidCodes);
      const { exportDiscountCodesToPdf } = await import("@/lib/export-discount-codes");
      await exportDiscountCodesToPdf(
        { ...campaign, codes: valid },
        {
          title: p.pdfTitle,
          generatedAt: p.pdfGeneratedAt,
          discount: p.discount,
          codesCount: p.pdfCodesCount,
          createdAt: p.pdfCreatedAt,
          page: p.pdfPage,
          from: p.validFromDate,
          until: p.validUntilDate,
          always: p.alwaysValid,
        },
        locale === "it" ? "it-IT" : "en-GB",
        { sagraName, currency: settings.general.currency, timeZone: settings.general.timezone }
      );
      toast.success(p.pdfReady);
    });

  const exportCsv = () =>
    startExport(async () => {
      const r = await getCampaignWithCodes(campaign.id);
      if (!r.ok) return void toast.error(r.error);
      const rows = [["code", "redeemed_at", "order_id"], ...(r.data.codes ?? []).map((c) => [c.code, c.redeemAt ?? "", c.orderId ?? ""])];
      const blob = new Blob([rows.map((row) => row.join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${campaign.name.replace(/[^\w-]+/g, "_")}-codes.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success(p.exported);
    });

  return (
    <DetailCard
      title={campaign.name}
      subtitle={fill(p.off, { value: discount(campaign) })}
      badge={<StateBadge state={stateOf(campaign)} />}
      footer={
        <Button onClick={save} disabled={pending || !dirty}>
          {pending ? t.common.saving : t.common.save}
        </Button>
      }
    >
      <FormSection title={p.usage}>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-heading text-3xl font-bold tabular">
              {campaign.redeemedCount}
              <span className="text-lg text-muted-foreground"> / {campaign.codesCount}</span>
            </p>
            <p className="text-sm text-muted-foreground tabular">{Math.round(used * 100)}%</p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel" role="img" aria-label={fill(p.redeemed, { used: campaign.redeemedCount, total: campaign.codesCount })}>
            <div className="h-full rounded-full bg-yellow" style={{ width: `${used * 100}%` }} />
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          {printers.length ? (
            <Button
              variant="ink"
              disabled={pending}
              aria-disabled={!printable || undefined}
              className={cn(blockedClass)}
              onClick={guard(() => setPrintOpen(true))}
            >
              <PrinterIcon />
              {p.print}
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">{p.noPrinters}</p>
          )}
          <Button
            variant="outline"
            disabled={exporting || codes.length === 0}
            aria-disabled={!printable || undefined}
            className={cn(blockedClass)}
            onClick={guard(exportPdf)}
          >
            <FileTextIcon />
            {p.pdf}
          </Button>
          <Button variant="ghost" disabled={exporting} onClick={exportCsv}>
            <DownloadIcon />
            {p.export}
          </Button>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">{p.printHint}</p>
      </FormSection>
      <NameFields form={form} set={set} errors={errors} />
      <ValidityFields form={form} set={set} errors={errors} />
      <CodesList codes={codes} />

      <PrintCodesDialog
        open={printOpen}
        onOpenChange={setPrintOpen}
        printers={printers}
        printerId={printerId}
        onPrinter={setPrinterId}
        count={freeCodes}
        pending={pending}
        onPrint={() =>
          run(() => printCampaignCodes(campaign.id, printerId), p.printed, () => setPrintOpen(false))
        }
      />

      <AlertDialog open={blockedOpen} onOpenChange={setBlockedOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{p.blockedTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {state === "expired" ? p.blockedExpired : state === "upcoming" ? p.blockedUpcoming : p.blockedInactive}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>{p.blockedOk}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DetailCard>
  );
}

function CodesList({ codes }: { codes: DiscountCode[] }) {
  const { t, locale } = useI18n();
  const { settings } = useSagra();
  const p = t.promotions;
  const [filter, setFilter] = useState<"all" | "free" | "used">("all");
  const [all, setAll] = useState(false);
  const used = codes.filter((c) => c.orderId || c.redeemAt);
  const list = filter === "all" ? codes : filter === "used" ? used : codes.filter((c) => !c.orderId && !c.redeemAt);
  const shown = all ? list : list.slice(0, 30);
  const df = new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", { timeZone: settings.general.timezone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const filters = [
    { id: "all" as const, label: p.codesAll, n: codes.length },
    { id: "free" as const, label: p.codesFree, n: codes.length - used.length },
    { id: "used" as const, label: p.codesUsed, n: used.length },
  ];

  return (
    <FormSection title={p.codes}>
      <div role="tablist" aria-label={p.codes} className="flex flex-wrap gap-1.5">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => {
              setFilter(f.id);
              setAll(false);
            }}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors pointer-coarse:h-10",
              filter === f.id ? "bg-foreground text-background" : "bg-panel text-muted-foreground hover:text-foreground"
            )}
          >
            {f.label}
            <span className="tabular opacity-70">{f.n}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">{p.noCodes}</p>
      ) : (
        <div className="overflow-hidden rounded-md border border-border">
          <table className="w-full text-sm">
            <thead className="bg-panel text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{p.code}</th>
                <th className="px-3 py-2 font-medium">{p.status}</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">{p.usedAt}</th>
                <th className="px-3 py-2 text-right font-medium">{p.order}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => {
                const isUsed = !!(c.orderId || c.redeemAt);
                return (
                  <tr key={c.code} className="border-t border-border">
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        title={p.copyCode}
                        onClick={() => navigator.clipboard.writeText(c.code).then(() => toast.success(p.codeCopied))}
                        className="font-mono font-semibold tracking-wide hover:underline hover:decoration-yellow hover:decoration-2"
                      >
                        {c.code}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant={isUsed ? "muted" : "success"}>{isUsed ? p.statusUsed : p.statusFree}</Badge>
                    </td>
                    <td className="hidden px-3 py-2 text-muted-foreground tabular sm:table-cell">{c.redeemAt ? df.format(new Date(c.redeemAt)) : "—"}</td>
                    <td className="px-3 py-2 text-right">
                      {c.orderId ? (
                        <Link href={`/manage/orders?order=${c.orderId}`} className="text-sm font-semibold underline decoration-yellow decoration-2 underline-offset-4 hover:decoration-foreground">
                          {p.openOrder}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.length > 30 && (
            <div className="border-t border-border p-1.5">
              <Button variant="ghost" size="sm" className="w-full" onClick={() => setAll((v) => !v)}>
                {all ? t.reports.showLess : fill(t.reports.showAll, { n: list.length })}
              </Button>
            </div>
          )}
        </div>
      )}
    </FormSection>
  );
}

/** Where the codes go: one printer picked from the list, then one button to print. */
function PrintCodesDialog({
  open,
  onOpenChange,
  printers,
  printerId,
  onPrinter,
  count,
  pending,
  onPrint,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  printers: Printer[];
  printerId: string;
  onPrinter: (id: string) => void;
  count: number;
  pending: boolean;
  onPrint: () => void;
}) {
  const { t } = useI18n();
  const p = t.promotions;
  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle>{p.print}</DialogTitle>
          <DialogDescription>{fill(p.printDialogBody, { n: count })}</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label={p.printer} className="grid max-h-[50svh] grid-cols-[minmax(0,1fr)] gap-1.5 overflow-x-hidden overflow-y-auto overscroll-contain p-3">
          {printers.map((pr) => {
            const on = pr.id === printerId;
            const offline = pr.status !== "ONLINE";
            return (
              <button
                key={pr.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onPrinter(pr.id)}
                className={cn(
                  "flex min-h-14 w-full min-w-0 items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors",
                  on ? "border-foreground bg-yellow-soft" : "border-border hover:bg-panel"
                )}
              >
                <PrinterIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{pr.name}</span>
                  <span className="block truncate text-xs text-muted-foreground tabular">
                    {pr.description || `${pr.ip}:${pr.port}`}
                  </span>
                </span>
                {offline && (
                  <Badge variant={pr.status === "ERROR" ? "danger" : "muted"}>{p.printerStatus[pr.status]}</Badge>
                )}
                <CheckIcon className={cn("size-4 shrink-0", on ? "opacity-100" : "opacity-0")} />
              </button>
            );
          })}
        </div>
        <DialogFooter className="m-0 rounded-b-lg border-t border-border px-5 py-3">
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button variant="ink" disabled={pending || !printerId} onClick={onPrint}>
            <PrinterIcon />
            {pending ? p.printing : fill(p.printN, { n: count })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
