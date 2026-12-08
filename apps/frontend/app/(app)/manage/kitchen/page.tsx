import type { Metadata } from "next";
import { getPrinters, getStations } from "@/actions/devices";
import { getCategories } from "@/actions/menu";
import { LoadError } from "@/components/common/load-error";
import { KitchenManager } from "@/components/manage/kitchen/kitchen-manager";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Cucina e stampa" };

export default async function KitchenPage({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  const sp = await searchParams;
  const [stations, printers, categories] = await Promise.all([settle(getStations()), settle(getPrinters()), settle(getCategories())]);
  if (!stations.ok && !printers.ok) return <LoadError />;
  return (
    <KitchenManager
      tab={sp.tab === "printers" ? "printers" : "stations"}
      selected={sp.id ?? null}
      stations={stations.ok ? stations.value : []}
      printers={printers.ok ? printers.value : []}
      categories={categories.ok ? [...categories.value].sort((a, b) => a.position - b.position) : []}
    />
  );
}
