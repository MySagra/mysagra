import type { Metadata } from "next";
import { getDisplays, getStations } from "@/actions/devices";
import { getCategories } from "@/actions/menu";
import { LoadError } from "@/components/common/load-error";
import { KitchenManager } from "@/components/manage/kitchen/kitchen-manager";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Postazioni e schermi" };

export default async function KitchenPage({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  const sp = await searchParams;
  const [stations, displays, categories] = await Promise.all([settle(getStations()), settle(getDisplays()), settle(getCategories())]);
  if (!stations.ok && !displays.ok) return <LoadError />;
  return (
    <KitchenManager
      tab={sp.tab === "displays" ? "displays" : "stations"}
      selected={sp.id ?? null}
      stations={stations.ok ? stations.value : []}
      displays={displays.ok ? displays.value : []}
      categories={categories.ok ? [...categories.value].sort((a, b) => a.position - b.position) : []}
    />
  );
}
