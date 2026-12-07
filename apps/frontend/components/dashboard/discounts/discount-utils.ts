import type { DiscountCampaign } from "@/lib/api-schemas";
import type { Translations } from "@/lib/i18n";

export type CampaignStatus = "ACTIVE" | "INACTIVE" | "SCHEDULED" | "EXPIRED";

// Same rules the backend applies when a code is redeemed
export function campaignStatus(campaign: DiscountCampaign, now = new Date()): CampaignStatus {
  if (!campaign.active) return "INACTIVE";
  if (campaign.validTo && now > new Date(campaign.validTo)) return "EXPIRED";
  if (campaign.validFrom && now < new Date(campaign.validFrom)) return "SCHEDULED";
  return "ACTIVE";
}

export function statusLabel(t: Translations, status: CampaignStatus) {
  return {
    ACTIVE: t.discounts.statusActive,
    INACTIVE: t.discounts.statusInactive,
    SCHEDULED: t.discounts.statusScheduled,
    EXPIRED: t.discounts.statusExpired,
  }[status];
}

export const STATUS_VARIANT: Record<CampaignStatus, "default" | "secondary" | "outline" | "destructive"> = {
  ACTIVE: "default",
  SCHEDULED: "secondary",
  INACTIVE: "outline",
  EXPIRED: "destructive",
};

// "20%" or "5,00 €"
export function formatDiscountValue(
  campaign: Pick<DiscountCampaign, "type" | "value">,
  intlLocale: string,
  formatCurrency: (value: number) => string
) {
  if (campaign.type === "PERCENT") {
    return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 }).format(campaign.value)}%`;
  }
  return formatCurrency(campaign.value);
}

export function dateTimeFormatter(intlLocale: string, timeZone: string) {
  const formatter = new Intl.DateTimeFormat(intlLocale, { dateStyle: "medium", timeStyle: "short", timeZone });
  return (value: string) => formatter.format(new Date(value));
}

export function formatValidity(
  t: Translations,
  campaign: Pick<DiscountCampaign, "validFrom" | "validTo">,
  formatDate: (value: string) => string
) {
  const { validFrom, validTo } = campaign;
  if (validFrom && validTo) return `${formatDate(validFrom)} – ${formatDate(validTo)}`;
  if (validFrom) return t.discounts.fromDate.replace("{date}", formatDate(validFrom));
  if (validTo) return t.discounts.untilDate.replace("{date}", formatDate(validTo));
  return t.discounts.alwaysValid;
}
