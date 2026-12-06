"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer } from "@/lib/api-types";
import { DiscountCampaign } from "@/lib/api-schemas";
import {
  getDiscountCampaignWithCodes,
  printDiscountCodes,
} from "@/actions/discounts";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { FileDownIcon, PrinterIcon, SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/contexts/locale-context";
import {
  INTL_LOCALE,
  useCurrencyFormatter,
  useSagraSettings,
} from "@/contexts/sagra-settings-context";
import {
  STATUS_VARIANT,
  campaignStatus,
  dateTimeFormatter,
  formatDiscountValue,
  formatValidity,
  statusLabel,
} from "./discount-utils";

type CodesFilter = "ALL" | "FREE" | "USED";

interface CampaignCodesSheetProps {
  /** null closes the sheet */
  campaign: DiscountCampaign | null;
  printers: Printer[];
  /** printed on every ticket */
  sagraName: string;
  onOpenChange: (open: boolean) => void;
}

export function CampaignCodesSheet({
  campaign,
  printers,
  sagraName,
  onOpenChange,
}: CampaignCodesSheetProps) {
  const { t, locale } = useLocale();
  const { general } = useSagraSettings();
  const formatCurrency = useCurrencyFormatter();
  const intlLocale = INTL_LOCALE[locale];
  const formatDate = dateTimeFormatter(intlLocale, general.timezone);

  const [detail, setDetail] = useState<DiscountCampaign | null>(null);
  const [filter, setFilter] = useState<CodesFilter>("ALL");
  const [search, setSearch] = useState("");
  const [printerId, setPrinterId] = useState("");
  const [isPrinting, setIsPrinting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // A just created campaign already has its codes, the others are loaded on open
  useEffect(() => {
    if (!campaign) return;
    setFilter("ALL");
    setSearch("");

    if (campaign.codes) {
      setDetail(campaign);
      return;
    }

    setDetail(null);
    let cancelled = false;
    getDiscountCampaignWithCodes(campaign.id).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setDetail(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [campaign]);

  // Keep the last campaign while the sheet closes, so the content doesn't vanish during the animation
  const shown = detail ?? campaign;
  const codes = detail?.codes;

  const filteredCodes = useMemo(() => {
    if (!codes) return [];
    const query = search.trim().toUpperCase();
    return codes.filter((code) => {
      if (filter === "FREE" && code.orderId) return false;
      if (filter === "USED" && !code.orderId) return false;
      return !query || code.code.includes(query);
    });
  }, [codes, filter, search]);

  async function handlePrint() {
    if (!shown || !printerId) return;
    setIsPrinting(true);
    const result = await printDiscountCodes(shown.id, printerId);
    setIsPrinting(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(t.discounts.toastPrinted);
  }

  async function handleExport() {
    if (!detail) return;
    setIsExporting(true);
    try {
      // jsPDF is loaded only when a PDF is actually exported
      const { exportDiscountCodesToPdf } = await import(
        "@/lib/export-discount-codes"
      );
      await exportDiscountCodesToPdf(detail, t, intlLocale, {
        sagraName,
        currency: general.currency,
        timeZone: general.timezone,
      });
    } finally {
      setIsExporting(false);
    }
  }

  const filters: { value: CodesFilter; label: string }[] = [
    { value: "ALL", label: t.discounts.filterAll },
    { value: "FREE", label: t.discounts.filterFree },
    { value: "USED", label: t.discounts.filterUsed },
  ];

  const status = shown ? campaignStatus(shown) : null;
  const usage =
    shown && shown.codesCount > 0
      ? (shown.redeemedCount / shown.codesCount) * 100
      : 0;

  return (
    <Sheet open={!!campaign} onOpenChange={onOpenChange}>
      {/* the base sheet caps the width with data-[side=right]:sm:max-w-sm: override it with the same variant */}
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-lg">
        {shown && status && (
          <>
            <SheetHeader className="border-b px-6 py-4">
              <SheetTitle className="pr-8 text-xl">{shown.name}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-2">
                <Badge variant={STATUS_VARIANT[status]}>
                  {statusLabel(t, status)}
                </Badge>
                <span>{t.discounts.codesTitle}</span>
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-4 border-b px-6 py-4">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">
                    {t.discounts.columnDiscount}
                  </dt>
                  <dd className="font-medium tabular-nums">
                    {formatDiscountValue(shown, intlLocale, formatCurrency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">
                    {t.discounts.columnUsage}
                  </dt>
                  <dd className="space-y-1.5">
                    <span className="font-medium tabular-nums">
                      {shown.redeemedCount} / {shown.codesCount}
                    </span>
                    <Progress value={usage} />
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">
                    {t.discounts.columnValidity}
                  </dt>
                  <dd>{formatValidity(t, shown, formatDate)}</dd>
                </div>
                {shown.description && (
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">
                      {t.discounts.descriptionLabel}
                    </dt>
                    <dd className="text-muted-foreground">
                      {shown.description}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="space-y-2">
                <div className="flex gap-2">
                  <Select
                    value={printerId}
                    onValueChange={setPrinterId}
                    disabled={printers.length === 0}
                  >
                    <SelectTrigger
                      className="min-w-0 flex-1"
                      aria-label={t.discounts.printLabel}
                    >
                      <SelectValue
                        placeholder={
                          printers.length === 0
                            ? t.discounts.noPrinters
                            : t.discounts.printerPlaceholder
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {printers.map((printer) => (
                        <SelectItem key={printer.id} value={printer.id}>
                          {printer.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    onClick={handlePrint}
                    disabled={!printerId || isPrinting}
                  >
                    <PrinterIcon className="h-4 w-4 mr-2" />
                    {isPrinting ? t.discounts.printing : t.discounts.print}
                  </Button>
                </div>
                <Button
                  className="w-full"
                  onClick={handleExport}
                  disabled={!codes || isExporting}
                >
                  <FileDownIcon className="h-4 w-4 mr-2" />
                  {t.discounts.exportPdf}
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2 px-6 pt-4">
              <div className="relative flex-1">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t.discounts.codesSearchPlaceholder}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="flex rounded-lg border p-0.5" role="radiogroup">
                {filters.map(({ value, label }) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    role="radio"
                    aria-checked={filter === value}
                    variant={filter === value ? "secondary" : "ghost"}
                    className="h-7 px-2.5"
                    onClick={() => setFilter(value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-3">
              {!codes ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                  <Spinner />
                  {t.discounts.loadingCodes}
                </div>
              ) : filteredCodes.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  {t.discounts.noCodesFound}
                </p>
              ) : (
                <ul className="divide-y">
                  {filteredCodes.map((code) => (
                    <li
                      key={code.code}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <span
                        className={
                          code.orderId
                            ? "font-mono text-base tracking-wider text-muted-foreground line-through"
                            : "font-mono text-base font-semibold tracking-wider"
                        }
                      >
                        {code.code}
                      </span>
                      <span className="flex items-center gap-2 text-right">
                        {code.redeemAt && (
                          <span className="hidden text-xs text-muted-foreground sm:inline">
                            {formatDate(code.redeemAt)}
                          </span>
                        )}
                        <Badge variant={code.orderId ? "outline" : "secondary"}>
                          {code.orderId
                            ? t.discounts.codeUsed
                            : t.discounts.codeFree}
                        </Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
