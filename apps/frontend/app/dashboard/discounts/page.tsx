import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DiscountsContent } from "@/components/dashboard/discounts/discounts-content";
import { getDiscountCampaigns } from "@/actions/discounts";
import { getPrinters } from "@/actions/printers";
import { getSettings } from "@/actions/settings";
import { Printer } from "@/lib/api-types";
import { DiscountCampaign } from "@/lib/api-schemas";
import { isRedirectError } from "next/dist/client/components/redirect-error";

export default async function DiscountsPage() {
  let campaigns: DiscountCampaign[] = [];
  let printers: Printer[] = [];
  let sagraName = "";

  try {
    const [loadedCampaigns, loadedPrinters, settings] = await Promise.all([
      getDiscountCampaigns(),
      getPrinters(),
      getSettings(),
    ]);
    campaigns = loadedCampaigns;
    printers = loadedPrinters;
    sagraName = settings.sagra.name;
  } catch (error) {
    if (isRedirectError(error)) throw error;
    campaigns = [];
    printers = [];
  }

  return (
    <>
      <DashboardHeader navKey="discounts" />
      <DiscountsContent initialCampaigns={campaigns} printers={printers} sagraName={sagraName} />
    </>
  );
}
