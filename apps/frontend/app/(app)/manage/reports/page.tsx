import type { Metadata } from "next";
import { getReports } from "@/actions/reports";
import { getSettings } from "@/actions/settings";
import { LoadError } from "@/components/common/load-error";
import { ReportsView, type RangeId } from "@/components/manage/reports/reports-view";
import { buildBuckets, defaultSize, floorToBucket, sizesFor, type BucketSize } from "@/lib/report-buckets";
import { summarizeReports } from "@/lib/report-summary";
import { serviceDayStart } from "@/lib/service-day";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Report" };

const DAY = 24 * 3600 * 1000;
const RANGES: RangeId[] = ["tonight", "yesterday", "week", "month", "custom"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const inFuture = (d: Date) => d.getTime() > Date.now();
const nowSlot = (size: BucketSize, tz: string) => new Date(floorToBucket(Date.now(), size, tz)).toISOString();

/** 07:00 of the given calendar day in the sagra time zone. */
const nightOf = (date: string, tz: string) => serviceDayStart(tz, new Date(`${date}T12:00:00Z`));

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string; group?: string }>;
}) {
  const sp = await searchParams;
  const settings = await settle(getSettings());
  const tz = settings.ok ? settings.value.settings.general.timezone : "Europe/Rome";
  const tonight = serviceDayStart(tz);

  let range: RangeId = RANGES.includes(sp.range as RangeId) ? (sp.range as RangeId) : "tonight";
  let from = tonight;
  let to = new Date(tonight.getTime() + DAY);
  if (range === "yesterday") {
    from = new Date(tonight.getTime() - DAY);
    to = tonight;
  } else if (range === "week") from = new Date(tonight.getTime() - 6 * DAY);
  else if (range === "month") from = new Date(tonight.getTime() - 29 * DAY);
  else if (range === "custom") {
    if (sp.from && DATE_RE.test(sp.from)) {
      from = nightOf(sp.from, tz);
      const end = sp.to && DATE_RE.test(sp.to) && sp.to >= sp.from ? sp.to : sp.from;
      to = new Date(nightOf(end, tz).getTime() + DAY);
    } else range = "tonight";
  }

  const span = to.getTime() - from.getTime();
  const sizes = sizesFor(span);
  const size: BucketSize = sizes.includes(sp.group as BucketSize) ? (sp.group as BucketSize) : defaultSize(span);
  // Hourly rows let every slot size start at 07:00 on the sagra's clock; very long spans fall back to days
  const raw = await settle(
    getReports({ from: from.toISOString(), to: inFuture(to) ? undefined : to.toISOString(), groupBy: span > 32 * DAY ? "day" : "1h" })
  );
  if (!raw.ok) return <LoadError />;

  return (
    <ReportsView
      range={range}
      from={from.toISOString()}
      to={to.toISOString()}
      customFrom={sp.from ?? ""}
      customTo={sp.to ?? ""}
      size={size}
      sizes={sizes}
      summary={summarizeReports(raw.value)}
      buckets={buildBuckets(raw.value, size, tz, { from, to })}
      liveAt={inFuture(to) ? nowSlot(size, tz) : null}
    />
  );
}
