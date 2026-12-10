import type { Metadata } from "next";
import { getCategories } from "@/actions/menu";
import { getOrders } from "@/actions/orders";
import { getSettings } from "@/actions/settings";
import { LoadError } from "@/components/common/load-error";
import { OrdersExplorer } from "@/components/manage/orders/orders-explorer";
import { ordersParams, parseOrdersQuery, type SearchParams } from "@/lib/orders-query";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Ordini" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const settings = await settle(getSettings());
  const tz = settings.ok ? settings.value.settings.general.timezone : "Europe/Rome";
  const query = parseOrdersQuery(sp);

  const [orders, categories] = await Promise.all([settle(getOrders(ordersParams(query, tz, 50))), settle(getCategories(true))]);
  if (!orders.ok) return <LoadError />;

  return (
    <OrdersExplorer
      query={query}
      orders={orders.value.data}
      pagination={orders.value.pagination}
      categories={categories.ok ? [...categories.value].sort((a, b) => a.position - b.position) : []}
    />
  );
}
