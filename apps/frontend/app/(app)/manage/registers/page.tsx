import type { Metadata } from "next";
import { getCashRegisters, getDisplays, getPrinters, getStations } from "@/actions/devices";
import { LoadError } from "@/components/common/load-error";
import { RegistersManager } from "@/components/manage/registers/registers-manager";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Casse e schermi" };

export default async function RegistersPage({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  const sp = await searchParams;
  const [registers, displays, printers, stations] = await Promise.all([
    settle(getCashRegisters()),
    settle(getDisplays()),
    settle(getPrinters()),
    settle(getStations()),
  ]);
  if (!registers.ok && !displays.ok) return <LoadError />;
  return (
    <RegistersManager
      tab={sp.tab === "displays" ? "displays" : "registers"}
      selected={sp.id ?? null}
      registers={registers.ok ? registers.value : []}
      displays={displays.ok ? displays.value : []}
      printers={printers.ok ? printers.value : []}
      stations={stations.ok ? stations.value : []}
    />
  );
}
