import type { Metadata } from "next";
import { getPrinters } from "@/actions/devices";
import { getCampaignWithCodes, getCampaigns } from "@/actions/promotions";
import { LoadError } from "@/components/common/load-error";
import { PromotionsManager } from "@/components/manage/promotions/promotions-manager";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Promozioni" };

export default async function PromotionsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const sp = await searchParams;
  const withCodes = sp.id && sp.id !== "new" ? getCampaignWithCodes(sp.id) : null;
  const [campaigns, printers, detail] = await Promise.all([settle(getCampaigns()), settle(getPrinters()), withCodes]);
  if (!campaigns.ok) return <LoadError />;
  const sorted = [...campaigns.value].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <PromotionsManager
      campaigns={sorted}
      printers={printers.ok ? printers.value : []}
      selected={sp.id ?? null}
      codes={detail?.ok ? (detail.data.codes ?? []) : []}
    />
  );
}
