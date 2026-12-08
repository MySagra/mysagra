"use client";

import { PageBody, PageHeader } from "@/components/common/page-header";
import { SegmentedTabs } from "@/components/common/segmented-tabs";
import { useI18n } from "@/lib/i18n/client";
import type { Banner, Food, OrderInstruction } from "@/lib/types";
import { BannersView } from "./banners-view";
import { HoursView } from "./hours-view";
import { InstructionsView } from "./instructions-view";

export function CustomerAppManager({
  tab,
  selected,
  banners,
  instructions,
  foods,
}: {
  tab: "banners" | "instructions" | "hours";
  selected: string | null;
  banners: Banner[];
  instructions: OrderInstruction[];
  foods: Food[];
}) {
  const { t } = useI18n();
  const c = t.customerApp;
  return (
    <PageBody>
      <PageHeader
        title={c.title}
        description={c.subtitle}
        actions={
          <SegmentedTabs
            label={c.title}
            active={tab}
            items={[
              { id: "banners", label: c.tabBanners, href: "/manage/customer-app", count: banners.length },
              { id: "instructions", label: c.tabInstructions, href: "/manage/customer-app?tab=instructions", count: instructions.length },
              { id: "hours", label: c.tabHours, href: "/manage/customer-app?tab=hours" },
            ]}
          />
        }
      />
      <div className="mt-6">
        {tab === "banners" && <BannersView banners={banners} foods={foods} selected={selected} />}
        {tab === "instructions" && <InstructionsView instructions={instructions} />}
        {tab === "hours" && <HoursView />}
      </div>
    </PageBody>
  );
}
