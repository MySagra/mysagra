/** Money is a decimal string on the wire; format it in the sagra currency. */
export function formatMoney(value: string | number | null | undefined, currency: string, locale: string) {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  return new Intl.NumberFormat(locale === "it" ? "it-IT" : "en-GB", {
    style: "currency",
    currency,
    // "$", not "USD" or "US$": short enough for the big figures
    currencyDisplay: "narrowSymbol",
  }).format(Number.isFinite(n) ? n : 0);
}

export function formatTime(iso: string | Date, timeZone: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

export function formatDateTime(iso: string | Date, timeZone: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", {
    timeZone,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

/** Minutes elapsed, for "3 min ago" style labels. */
export function minutesSince(iso: string, now = Date.now()) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}
