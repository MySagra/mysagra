"use client";

import { DiscountCampaign } from "@/lib/api-schemas";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PencilIcon, TicketIcon } from "lucide-react";
import { useLocale } from "@/contexts/locale-context";
import { INTL_LOCALE, useCurrencyFormatter } from "@/contexts/sagra-settings-context";
import { useTimezone } from "@/contexts/timezone-context";
import {
  STATUS_VARIANT,
  campaignStatus,
  dateTimeFormatter,
  formatDiscountValue,
  formatValidity,
  statusLabel,
} from "./discount-utils";

interface DiscountsTableProps {
  campaigns: DiscountCampaign[];
  canEdit: boolean;
  onEdit: (campaign: DiscountCampaign) => void;
  onOpenCodes: (campaign: DiscountCampaign) => void;
}

export function DiscountsTable({ campaigns, canEdit, onEdit, onOpenCodes }: DiscountsTableProps) {
  const { t, locale } = useLocale();
  const formatCurrency = useCurrencyFormatter();
  const formatDate = dateTimeFormatter(INTL_LOCALE[locale], useTimezone());

  if (campaigns.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed p-8">
        <p className="text-muted-foreground text-sm">{t.discounts.noCampaignsFound}</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="w-10" />
            <TableHead className="font-medium">{t.discounts.columnName}</TableHead>
            <TableHead className="font-medium">{t.discounts.columnDiscount}</TableHead>
            <TableHead className="hidden lg:table-cell font-medium">{t.discounts.columnValidity}</TableHead>
            <TableHead className="hidden sm:table-cell font-medium">{t.discounts.columnUsage}</TableHead>
            <TableHead className="hidden md:table-cell font-medium">{t.discounts.columnStatus}</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {campaigns.map((campaign) => {
            const status = campaignStatus(campaign);
            const usage = campaign.codesCount > 0 ? (campaign.redeemedCount / campaign.codesCount) * 100 : 0;
            return (
              <TableRow
                key={campaign.id}
                className="cursor-pointer"
                onClick={() => onOpenCodes(campaign)}
              >
                <TableCell className="w-10">
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t.discounts.editTitle}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(campaign);
                      }}
                    >
                      <PencilIcon className="h-4 w-4" />
                    </Button>
                  )}
                </TableCell>
                <TableCell className="max-w-56">
                  <span className="block truncate font-medium" title={campaign.name}>
                    {campaign.name}
                  </span>
                  {campaign.description && (
                    <span className="block truncate text-xs text-muted-foreground" title={campaign.description}>
                      {campaign.description}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary" className="tabular-nums">
                    {formatDiscountValue(campaign, INTL_LOCALE[locale], formatCurrency)}
                  </Badge>
                </TableCell>
                <TableCell className="hidden lg:table-cell text-muted-foreground text-xs">
                  {formatValidity(t, campaign, formatDate)}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <div className="flex min-w-28 flex-col gap-1.5">
                    <span className="text-xs tabular-nums">
                      {campaign.redeemedCount} / {campaign.codesCount}
                    </span>
                    <Progress value={usage} />
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <Badge variant={STATUS_VARIANT[status]}>{statusLabel(t, status)}</Badge>
                </TableCell>
                <TableCell className="w-10">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t.discounts.viewCodes}
                    title={t.discounts.viewCodes}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenCodes(campaign);
                    }}
                  >
                    <TicketIcon className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
