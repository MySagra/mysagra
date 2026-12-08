import type { Metadata } from "next";
import { getOrders } from "@/actions/orders";
import { getReports } from "@/actions/reports";
import { getSettings } from "@/actions/settings";
import { Dashboard } from "@/components/manage/dashboard";
import { getSessionUser } from "@/lib/auth";
import { buildBuckets } from "@/lib/report-buckets";
import { summarizeReports } from "@/lib/report-summary";
import { serviceDayStart } from "@/lib/service-day";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Panoramica" };

const DAY = 24 * 3600 * 1000;

export default async function OverviewPage() {
  const user = await getSessionUser();
  const canReports = user?.role === "admin" || user?.role === "maintainer";
  const settings = await settle(getSettings());
  const tz = settings.ok ? settings.value.settings.general.timezone : "Europe/Rome";
  const tonight = serviceDayStart(tz);
  const yesterday = new Date(tonight.getTime() - DAY);

  const [latest, inProgress, today, hourly, lastNight] = await Promise.all([
    settle(getOrders({ dateFrom: tonight.toISOString(), limit: 20, sortBy: "createdAt" })),
    settle(getOrders({ dateFrom: tonight.toISOString(), status: ["PENDING", "CONFIRMED", "PARTIAL", "COMPLETED"], limit: 20 })),
    canReports ? settle(getReports({ from: tonight.toISOString(), groupBy: "all" })) : null,
    canReports ? settle(getReports({ from: tonight.toISOString(), groupBy: "1h" })) : null,
    canReports ? settle(getReports({ from: yesterday.toISOString(), to: tonight.toISOString(), groupBy: "all" })) : null,
  ]);

  return (
    <Dashboard
      since={tonight.toISOString()}
      summary={today?.ok ? summarizeReports(today.value) : null}
      lastNightRevenue={lastNight?.ok ? summarizeReports(lastNight.value).revenue : null}
      buckets={
        hourly?.ok
          ? buildBuckets(hourly.value, "1h", tz, { from: tonight, to: new Date(tonight.getTime() + DAY) }).map((b) => ({ at: b.at, revenue: b.revenue, orders: b.orders }))
          : []
      }
      ordersCount={latest.ok ? latest.value.pagination.totalItems : 0}
      inProgress={inProgress.ok ? inProgress.value.pagination.totalItems : 0}
      latest={latest.ok ? latest.value.data.slice(0, 8) : []}
    />
  );
}
