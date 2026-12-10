import type { Metadata } from "next";
import { getCashRegisters, getPrinters } from "@/actions/devices";
import { LoadError } from "@/components/common/load-error";
import { RegistersManager } from "@/components/manage/registers/registers-manager";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Casse e stampanti" };

export default async function RegistersPage({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  const sp = await searchParams;
  const [registers, printers] = await Promise.all([settle(getCashRegisters()), settle(getPrinters())]);
  if (!registers.ok && !printers.ok) return <LoadError />;
  return (
    <RegistersManager
      tab={sp.tab === "printers" ? "printers" : "registers"}
      selected={sp.id ?? null}
      registers={registers.ok ? registers.value : []}
      printers={printers.ok ? printers.value : []}
    />
  );
}
