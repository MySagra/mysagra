import type { Metadata } from "next";
import { getPrinters, getStations } from "@/actions/devices";
import { getCategories, getIngredients } from "@/actions/menu";
import { LoadError } from "@/components/common/load-error";
import { MenuManager } from "@/components/manage/menu/menu-manager";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; cat?: string; food?: string; ing?: string }>;
}) {
  const sp = await searchParams;
  const [categories, ingredients, stations, printers] = await Promise.all([
    settle(getCategories(true)),
    settle(getIngredients()),
    settle(getStations()),
    settle(getPrinters()),
  ]);
  if (!categories.ok) return <LoadError />;

  return (
    <MenuManager
      view={sp.view === "ingredients" ? "ingredients" : "dishes"}
      selectedCategory={sp.cat ?? null}
      selectedFood={sp.food ?? null}
      selectedIngredient={sp.ing ?? null}
      categories={[...categories.value].sort((a, b) => a.position - b.position)}
      ingredients={ingredients.ok ? ingredients.value : []}
      stations={stations.ok ? stations.value : []}
      printers={printers.ok ? printers.value : []}
    />
  );
}
