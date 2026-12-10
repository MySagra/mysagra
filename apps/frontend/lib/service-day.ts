/**
 * A sagra "night" runs past midnight: the service day starts at 07:00 in the sagra
 * time zone (the same boundary the backend uses for sessions).
 */
export function serviceDayStart(timeZone: string, now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const h = get("hour");
  const m = get("minute");
  const s = get("second");
  // Time elapsed since local midnight, then step back to 07:00 of today or yesterday
  const sinceMidnight = ((h * 60 + m) * 60 + s) * 1000 + now.getMilliseconds();
  const midnight = now.getTime() - sinceMidnight;
  const seven = midnight + 7 * 3600 * 1000;
  return new Date(h >= 7 ? seven : seven - 24 * 3600 * 1000);
}

/** True while the customer app accepts orders according to the schedule. */
export function isWithinHours(opensAt: string, closesAt: string, timeZone: string, now = new Date()) {
  const hm = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(now);
  if (opensAt <= closesAt) return hm >= opensAt && hm < closesAt;
  return hm >= opensAt || hm < closesAt;
}
