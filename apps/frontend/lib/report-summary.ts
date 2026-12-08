import type { Report } from "./types";

export interface ReportSummary {
  revenue: number;
  cash: number;
  card: number;
  orders: number;
  /** Average time from order to ready, in milliseconds. */
  avgMs: number | null;
  foods: { id: string; name: string; categoryId: string; category: string; quantity: number; revenue: number }[];
  categories: { id: string; name: string; quantity: number; revenue: number }[];
  registers: { id: string; name: string; revenue: number; cash: number; card: number }[];
}

/** Sums report buckets (saved intervals plus the live one) into one view. */
export function summarizeReports(reports: Report[]): ReportSummary {
  const foods = new Map<string, ReportSummary["foods"][number]>();
  const categories = new Map<string, ReportSummary["categories"][number]>();
  const registers = new Map<string, ReportSummary["registers"][number]>();
  let revenue = 0;
  let cash = 0;
  let card = 0;
  let orders = 0;
  let avgSum = 0;
  let avgWeight = 0;

  for (const r of reports) {
    revenue += Number(r.totalRevenue);
    cash += Number(r.totalCashRevenue);
    card += Number(r.totalCardRevenue);
    orders += r.totalOrders;
    if (r.averageCompletionTime != null && r.totalOrders > 0) {
      avgSum += Number(r.averageCompletionTime) * r.totalOrders;
      avgWeight += r.totalOrders;
    }
    for (const c of r.categoryStats) {
      const cat = categories.get(c.categoryId) ?? { id: c.categoryId, name: c.categoryName, quantity: 0, revenue: 0 };
      cat.quantity += c.quantity;
      cat.revenue += Number(c.revenue);
      categories.set(c.categoryId, cat);
      for (const f of c.foodStats) {
        const food = foods.get(f.foodId) ?? { id: f.foodId, name: f.foodName, categoryId: c.categoryId, category: c.categoryName, quantity: 0, revenue: 0 };
        food.quantity += f.quantity;
        food.revenue += Number(f.revenue);
        foods.set(f.foodId, food);
      }
    }
    for (const cr of r.cashRegisterStats) {
      const reg = registers.get(cr.cashRegisterId) ?? { id: cr.cashRegisterId, name: cr.cashRegisterName, revenue: 0, cash: 0, card: 0 };
      reg.revenue += Number(cr.totalRevenue);
      reg.cash += Number(cr.totalCashRevenue);
      reg.card += Number(cr.totalCardRevenue);
      registers.set(cr.cashRegisterId, reg);
    }
  }

  const byQty = <T extends { quantity: number }>(a: T, b: T) => b.quantity - a.quantity;
  return {
    revenue,
    cash,
    card,
    orders,
    avgMs: avgWeight ? avgSum / avgWeight : null,
    foods: [...foods.values()].sort(byQty),
    categories: [...categories.values()].sort(byQty),
    registers: [...registers.values()].sort((a, b) => b.revenue - a.revenue),
  };
}
