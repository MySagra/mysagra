import type { OrdersQuery } from "@/components/manage/orders/orders-explorer";
import { serviceDayStart } from "./service-day";
import type { OrderStatus } from "./types";

const DAY = 24 * 3600 * 1000;
const STATUSES: OrderStatus[] = ["PENDING", "CONFIRMED", "PARTIAL", "COMPLETED", "PICKED_UP", "CANCELLED"];
const PERIODS = ["tonight", "yesterday", "week", "all", "custom"] as const;
const SORTS = ["createdAt", "confirmedAt", "completedAt"] as const;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const list = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : v.split(",")).filter(Boolean);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export type SearchParams = Record<string, string | string[] | undefined>;

/** Order filters as they live in the URL, shared by Ordini and the Servizio list. */
export function parseOrdersQuery(sp: SearchParams): OrdersQuery {
  return {
    q: one(sp.q) ?? "",
    status: list(sp.status).filter((s): s is OrderStatus => STATUSES.includes(s as OrderStatus)),
    period: (PERIODS as readonly string[]).includes(one(sp.period) ?? "") ? (one(sp.period) as OrdersQuery["period"]) : "tonight",
    from: DATE_RE.test(one(sp.from) ?? "") ? one(sp.from)! : "",
    to: DATE_RE.test(one(sp.to) ?? "") ? one(sp.to)! : "",
    category: list(sp.category),
    food: list(sp.food),
    discounted: one(sp.discounted) === "1",
    code: /^[A-Za-z0-9]{3,5}$/.test(one(sp.code) ?? "") ? one(sp.code)!.toUpperCase() : "",
    ticket: /^\d{1,6}$/.test(one(sp.ticket) ?? "") ? one(sp.ticket)! : "",
    sort: (SORTS as readonly string[]).includes(one(sp.sort) ?? "") ? (one(sp.sort) as OrdersQuery["sort"]) : "createdAt",
    page: Math.max(1, Number(one(sp.page)) || 1),
  };
}

/** The getOrders arguments for a query; a night runs from 07:00 to 07:00 in the sagra time zone. */
export function ordersParams(query: OrdersQuery, tz: string, limit: number) {
  const tonight = serviceDayStart(tz);
  let dateFrom: Date | undefined = tonight;
  let dateTo: Date | undefined;
  if (query.period === "yesterday") {
    dateFrom = new Date(tonight.getTime() - DAY);
    dateTo = tonight;
  } else if (query.period === "week") dateFrom = new Date(tonight.getTime() - 6 * DAY);
  else if (query.period === "all") dateFrom = undefined;
  else if (query.period === "custom") {
    dateFrom = query.from ? serviceDayStart(tz, new Date(`${query.from}T12:00:00Z`)) : undefined;
    dateTo = query.to ? new Date(serviceDayStart(tz, new Date(`${query.to}T12:00:00Z`)).getTime() + DAY) : undefined;
  }
  return {
    search: query.q || undefined,
    status: query.status.length ? query.status : undefined,
    dateFrom: dateFrom?.toISOString(),
    dateTo: dateTo?.toISOString(),
    category: query.category,
    food: query.food,
    onlyDiscounted: query.discounted,
    displayCode: query.code || undefined,
    ticketNumber: query.ticket ? Number(query.ticket) : undefined,
    sortBy: query.sort,
    page: query.page,
    limit,
  };
}

/** How many filters are set beyond the defaults (search text excluded). */
export function countFilters(q: Pick<OrdersQuery, "code" | "ticket" | "status" | "category" | "food" | "discounted" | "period">) {
  return (q.code ? 1 : 0) + (q.ticket ? 1 : 0) + q.status.length + q.category.length + q.food.length + (q.discounted ? 1 : 0) + (q.period !== "tonight" ? 1 : 0);
}
