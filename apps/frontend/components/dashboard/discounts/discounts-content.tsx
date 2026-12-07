"use client";

import { useMemo, useState } from "react";
import { Printer } from "@/lib/api-types";
import { DiscountCampaign } from "@/lib/api-schemas";
import { DiscountsToolbar } from "./discounts-toolbar";
import { DiscountsTable } from "./discounts-table";
import { CampaignDialog } from "./campaign-dialog";
import { CampaignCodesSheet } from "./campaign-codes-sheet";
import { useRole } from "@/hooks/use-role";
import { StationsTableSkeleton } from "@/components/dashboard/stations/stations-table-skeleton";

interface DiscountsContentProps {
  initialCampaigns: DiscountCampaign[];
  printers: Printer[];
  sagraName: string;
}

// The list keeps only the campaign data, the codes are loaded by the sheet
function withoutCodes(campaign: DiscountCampaign): DiscountCampaign {
  return { ...campaign, codes: undefined };
}

export function DiscountsContent({ initialCampaigns, printers, sagraName }: DiscountsContentProps) {
  const { canManageDiscounts, isSessionLoading } = useRole();
  const [campaigns, setCampaigns] = useState<DiscountCampaign[]>(initialCampaigns);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<DiscountCampaign | null>(null);
  const [codesCampaign, setCodesCampaign] = useState<DiscountCampaign | null>(null);

  const filteredCampaigns = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return campaigns;
    return campaigns.filter(
      (campaign) =>
        campaign.name.toLowerCase().includes(query) ||
        campaign.description?.toLowerCase().includes(query)
    );
  }, [campaigns, searchQuery]);

  function handleCreate() {
    setEditingCampaign(null);
    setDialogOpen(true);
  }

  function handleEdit(campaign: DiscountCampaign) {
    setEditingCampaign(campaign);
    setDialogOpen(true);
  }

  function handleSaved(saved: DiscountCampaign) {
    if (editingCampaign) {
      setCampaigns((prev) => prev.map((c) => (c.id === saved.id ? withoutCodes(saved) : c)));
    } else {
      setCampaigns((prev) => [withoutCodes(saved), ...prev]);
      // a new campaign comes with its codes: show them right away, ready to print or export
      setCodesCampaign(saved);
    }
    setDialogOpen(false);
    setEditingCampaign(null);
  }

  if (isSessionLoading) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
        <StationsTableSkeleton />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
      <div className="max-w-5xl mx-auto w-full space-y-4">
        <DiscountsToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onCreateNew={handleCreate}
          canCreate={canManageDiscounts}
        />
        <DiscountsTable
          campaigns={filteredCampaigns}
          canEdit={canManageDiscounts}
          onEdit={handleEdit}
          onOpenCodes={setCodesCampaign}
        />
        <CampaignDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          campaign={editingCampaign}
          onSaved={handleSaved}
        />
        <CampaignCodesSheet
          campaign={codesCampaign}
          printers={printers}
          sagraName={sagraName}
          onOpenChange={(open) => !open && setCodesCampaign(null)}
        />
      </div>
    </div>
  );
}
