import type { Metadata } from "next";
import { getCashRegisters, getPrinters } from "@/actions/devices";
import { getCategories } from "@/actions/menu";
import { getOrders } from "@/actions/orders";
import { getReports } from "@/actions/reports";
import { getSettings } from "@/actions/settings";
import { LoadError } from "@/components/common/load-error";
import { LiveView } from "@/components/live/live-view";
import { can, getSessionUser } from "@/lib/auth";
import { ordersParams, parseOrdersQuery, type SearchParams } from "@/lib/orders-query";
import { summarizeReports } from "@/lib/report-summary";
import { serviceDayStart } from "@/lib/service-day";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Servizio" };

export default async function LivePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const query = parseOrdersQuery(await searchParams);
  // Operators see neither the takings nor the closing: skip what only those need
  const manage = can((await getSessionUser())?.role).manage;
  const settings = await settle(getSettings());
  const tz = settings.ok ? settings.value.settings.general.timezone : "Europe/Rome";
  const since = serviceDayStart(tz).toISOString();

  const [categories, orders, reports, registers, printers] = await Promise.all([
    settle(getCategories(true)),
    settle(getOrders(ordersParams(query, tz, 30))),
    manage ? settle(getReports({ from: since, groupBy: "all" })) : null,
    manage ? settle(getCashRegisters()) : null,
    settle(getPrinters()),
  ]);

  if (!categories.ok && !orders.ok) return <LoadError />;

  return (
    <LiveView
      since={since}
      query={query}
      categories={categories.ok ? categories.value : []}
      orders={orders.ok ? orders.value.data : []}
      totalOrders={orders.ok ? orders.value.pagination.totalItems : 0}
      takings={reports?.ok ? summarizeReports(reports.value) : null}
      registers={registers?.ok ? registers.value : []}
      printers={printers.ok ? printers.value : null}
    />
  );
}
