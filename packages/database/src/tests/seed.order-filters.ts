/**
 * Seed Order Filters – Known foods and orders to check the `food` / `category`
 * filters of GET /v1/orders.
 *
 * Re-runnable: removes the data of the previous run before creating it again.
 * Prints, for each filter, the URL to call and the display codes it must return.
 *
 * Run with: tsx src/tests/seed.order-filters.ts
 */
import "dotenv/config";

import { PrismaClient } from "../generated/prisma_client/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { createCategory, createFood, createOrder, createOrderItem } from "../factories";

// ── Setup ─────────────────────────────────────────────────────────
const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });

// ── Scenario ──────────────────────────────────────────────────────
// Display codes are fixed (FT1…FT8) so they never collide with the generated ones
// and can be searched from the dashboard.
const MENU = {
  "Test Primi": { "Tagliatelle Test": 9, "Gnocchi Test": 8 },
  "Test Bevande": { "Acqua Test": 1.5, "Birra Test": 5 },
  "Test Dolci": { "Tiramisù Test": 4.5 },
} as const;

type CategoryName = keyof typeof MENU;
type FoodName = { [C in CategoryName]: keyof (typeof MENU)[C] }[CategoryName];

const ORDERS: { code: string; foods: FoodName[]; status?: "CONFIRMED" | "CANCELLED" }[] = [
  { code: "FT1", foods: ["Tagliatelle Test"] },
  { code: "FT2", foods: ["Gnocchi Test"] },
  { code: "FT3", foods: ["Tagliatelle Test", "Birra Test"] },
  { code: "FT4", foods: ["Acqua Test"] },
  { code: "FT5", foods: ["Gnocchi Test", "Acqua Test"] },
  { code: "FT6", foods: ["Tiramisù Test"] },
  { code: "FT7", foods: ["Tagliatelle Test", "Gnocchi Test", "Tiramisù Test"] },
  { code: "FT8", foods: ["Birra Test"], status: "CANCELLED" },
];

const CASES: { label: string; food?: FoodName[]; category?: CategoryName[]; expected: string[] }[] = [
  { label: "one food", food: ["Tagliatelle Test"], expected: ["FT1", "FT3", "FT7"] },
  { label: "two foods (any of them)", food: ["Tagliatelle Test", "Acqua Test"], expected: ["FT1", "FT3", "FT4", "FT5", "FT7"] },
  { label: "one category", category: ["Test Primi"], expected: ["FT1", "FT2", "FT3", "FT5", "FT7"] },
  { label: "one category, cancelled included", category: ["Test Bevande"], expected: ["FT3", "FT4", "FT5", "FT8"] },
  { label: "two categories (any of them)", category: ["Test Primi", "Test Dolci"], expected: ["FT1", "FT2", "FT3", "FT5", "FT6", "FT7"] },
  { label: "food AND category", food: ["Tagliatelle Test"], category: ["Test Bevande"], expected: ["FT3"] },
  { label: "food AND category, no match", food: ["Birra Test"], category: ["Test Dolci"], expected: [] },
];

const CUSTOMER = "Test filtri";

// ── Main Seed Function ────────────────────────────────────────────
async function seedOrderFilters() {
  console.log("[INFO] Starting order filters seed...\n");

  // ────────────────────────────────────────────────────────────────
  // 1. Cleanup — previous run (orders first, foods cascade with categories)
  // ────────────────────────────────────────────────────────────────
  const codes = ORDERS.map((o) => o.code);
  const deletedOrders = await prisma.order.deleteMany({ where: { displayCode: { in: codes } } });
  const deletedCategories = await prisma.category.deleteMany({
    where: { name: { in: Object.keys(MENU) } },
  });
  console.log(`[DONE] Removed ${deletedOrders.count} orders and ${deletedCategories.count} categories from a previous run\n`);

  // ────────────────────────────────────────────────────────────────
  // 2. Categories and foods
  // ────────────────────────────────────────────────────────────────
  console.log("[INFO] Creating categories and foods...");
  const categoryIds = new Map<string, string>();
  const foods = new Map<string, { id: string; price: number }>();
  const lastPosition = await prisma.category.aggregate({ _max: { position: true } });
  let position = (lastPosition._max.position ?? -1) + 1;

  for (const [categoryName, menuFoods] of Object.entries(MENU)) {
    const category = await createCategory(prisma, { name: categoryName, position: position++ });
    categoryIds.set(categoryName, category.id);
    for (const [foodName, price] of Object.entries(menuFoods)) {
      const food = await createFood(prisma, {
        name: foodName,
        description: "",
        price,
        categoryId: category.id,
      });
      foods.set(foodName, { id: food.id, price });
    }
  }
  console.log(`[DONE] ${categoryIds.size} categories and ${foods.size} foods created\n`);

  // ────────────────────────────────────────────────────────────────
  // 3. Orders with known content
  // ────────────────────────────────────────────────────────────────
  console.log("[INFO] Creating orders...");
  const now = Date.now();
  for (const [i, order] of ORDERS.entries()) {
    const items = order.foods.map((name) => foods.get(name)!);
    const subTotal = items.reduce((sum, f) => sum + f.price, 0);

    const created = await createOrder(prisma, {
      displayCode: order.code,
      customer: CUSTOMER,
      table: order.foods.join(" + ").slice(0, 50),
      status: order.status ?? "CONFIRMED",
      subTotal,
      total: subTotal,
      // a few minutes ago, so the "today" date filter includes them too
      createdAt: new Date(now - (ORDERS.length - i) * 60_000),
    });

    for (const food of items) {
      await createOrderItem(prisma, {
        orderId: created.id,
        foodId: food.id,
        quantity: 1,
        unitPrice: food.price,
        unitSurcharge: 0,
        total: food.price,
        notes: null,
      });
    }
  }
  console.log(`[DONE] ${ORDERS.length} orders created\n`);

  // ── Expected results ────────────────────────────────────────────
  console.log("---------------------------------------------------");
  console.log("[DONE] Order filters seed completed");
  console.log("---------------------------------------------------");
  for (const order of ORDERS) {
    console.log(`  ${order.code}  ${order.status ?? "CONFIRMED"}  ${order.foods.join(", ")}`);
  }
  console.log("");
  for (const c of CASES) {
    const params = new URLSearchParams();
    c.food?.forEach((name) => params.append("food", foods.get(name)!.id));
    c.category?.forEach((name) => params.append("category", categoryIds.get(name)!));
    const filters = [...(c.food ?? []), ...(c.category ?? [])].join(" + ");
    console.log(`  ${c.label}: ${filters}`);
    console.log(`    GET /v1/orders?${params}`);
    console.log(`    expected: ${c.expected.length ? c.expected.join(", ") : "(none)"}`);
  }
  console.log("---------------------------------------------------");
}

// ── Execute ───────────────────────────────────────────────────────
seedOrderFilters()
  .catch((e) => {
    console.error("[ERROR] Order filters seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
