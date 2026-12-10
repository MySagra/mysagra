import type { Metadata } from "next";
import { getBanners, getOrderInstructions } from "@/actions/customer-app";
import { getFoods } from "@/actions/menu";
import { LoadError } from "@/components/common/load-error";
import { CustomerAppManager } from "@/components/manage/customer-app/customer-app-manager";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "App clienti" };

export default async function CustomerAppPage({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  const sp = await searchParams;
  const [banners, instructions, foods] = await Promise.all([settle(getBanners()), settle(getOrderInstructions()), settle(getFoods())]);
  if (!banners.ok && !instructions.ok) return <LoadError />;
  const tab = sp.tab === "instructions" || sp.tab === "hours" ? sp.tab : "banners";
  return (
    <CustomerAppManager
      tab={tab}
      selected={sp.id ?? null}
      banners={banners.ok ? banners.value : []}
      instructions={instructions.ok ? instructions.value : []}
      foods={foods.ok ? [...foods.value].sort((a, b) => a.name.localeCompare(b.name)) : []}
    />
  );
}
