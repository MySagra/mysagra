"use server";

import { fetchApi } from "@/lib/api";
import { attempt } from "@/lib/action-result";
import { API } from "@/lib/endpoints";
import type { Order, OrderDetail, OrderStatus, Paginated } from "@/lib/types";
import { json, refreshAll } from "./_shared";

export async function getOrders(params: {
  search?: string;
  page?: number;
  limit?: number;
  status?: OrderStatus[];
  dateFrom?: string;
  dateTo?: string;
  sortBy?: "createdAt" | "confirmedAt" | "completedAt";
  food?: string[];
  category?: string[];
  onlyDiscounted?: boolean;
  displayCode?: string;
  ticketNumber?: number;
} = {}): Promise<Paginated<Order>> {
  const sp = new URLSearchParams();
  if (params.search) sp.set("search", params.search);
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  params.status?.forEach((s) => sp.append("status", s));
  if (params.dateFrom) sp.set("dateFrom", params.dateFrom);
  if (params.dateTo) sp.set("dateTo", params.dateTo);
  if (params.sortBy) sp.set("sortBy", params.sortBy);
  params.food?.forEach((f) => sp.append("food", f));
  params.category?.forEach((c) => sp.append("category", c));
  if (params.onlyDiscounted) sp.set("onlyDiscounted", "true");
  if (params.displayCode) sp.set("displayCode", params.displayCode);
  if (params.ticketNumber) sp.set("ticketNumber", String(params.ticketNumber));
  const q = sp.toString();
  return fetchApi<Paginated<Order>>(`${API.ORDERS.ALL}${q ? `?${q}` : ""}`);
}

/** Search used by the order finder: code, customer name or table. */
export async function searchOrders(term: string, dateFrom?: string) {
  // 20 is the smallest page the backend accepts (limit below it is a 400)
  return attempt(() => getOrders({ search: term.trim(), limit: 20, dateFrom }), "Ricerca non riuscita");
}

export async function getOrder(id: string) {
  return attempt(() => fetchApi<OrderDetail>(API.ORDERS.BY_ID(id)), "Ordine non trovato");
}

export async function reprintOrder(id: string, params: { orderItems?: string[]; reprintReceipt: boolean }) {
  return attempt(async () => {
    await fetchApi(API.ORDERS.REPRINT(id), json("POST", params));
  }, "Ristampa non riuscita");
}

export async function setOrderStatus(id: string, status: OrderStatus) {
  return attempt(async () => {
    await fetchApi(API.ORDERS.BY_ID(id), json("PATCH", { status }));
    refreshAll();
  }, "Aggiornamento dell'ordine non riuscito");
}
