"use server";

import type {
  CreateCategoryInput,
  CreateFoodInput,
  CreateIngredientInput,
  UpdateFoodInput,
  UpdateIngredientInput,
} from "@mysagra/schemas";
import { fetchApi } from "@/lib/api";
import { attempt } from "@/lib/action-result";
import { API } from "@/lib/endpoints";
import type { Category, Food, Ingredient } from "@/lib/types";
import { json, refreshAll } from "./_shared";

// Categories ------------------------------------------------------------------

export async function getCategories(withFoods = false): Promise<Category[]> {
  const q = withFoods ? "?include=foods.ingredients&foodsAvailable=all" : "";
  return fetchApi<Category[]>(`${API.CATEGORIES.ALL}${q}`);
}

export async function createCategory(data: CreateCategoryInput) {
  return attempt(async () => {
    const r = await fetchApi<Category>(API.CATEGORIES.ALL, json("POST", data));
    refreshAll();
    return r;
  }, "Errore nella creazione della categoria");
}

export async function updateCategory(
  id: string,
  data: { name: string; available: boolean; position: number; printerId: string | null; stationId: string | null }
) {
  return attempt(async () => {
    const r = await fetchApi<Category>(API.CATEGORIES.BY_ID(id), json("PUT", data));
    refreshAll();
    return r;
  }, "Errore nel salvataggio della categoria");
}

export async function setCategoryAvailability(id: string, available: boolean) {
  return attempt(async () => {
    const r = await fetchApi<Category>(API.CATEGORIES.BY_ID(id), json("PATCH", { available }));
    refreshAll();
    return r;
  }, "Errore nell'aggiornamento della disponibilità");
}

export async function setCategorySeparateTicket(id: string, separateTicket: boolean) {
  return attempt(async () => {
    await fetchApi(API.CATEGORIES.FOODS(id), json("PATCH", { separateTicket }));
    refreshAll();
  }, "Errore nell'aggiornamento dei ticket separati");
}

export async function reorderCategories(ids: string[]) {
  return attempt(async () => {
    await fetchApi(API.CATEGORIES.ORDER, json("PUT", { ids }));
    refreshAll();
  }, "Errore nel salvataggio dell'ordine");
}

export async function deleteCategory(id: string) {
  return attempt(async () => {
    await fetchApi(API.CATEGORIES.BY_ID(id), json("DELETE"));
    refreshAll();
  }, "Errore nell'eliminazione della categoria");
}

export async function uploadCategoryImage(id: string, formData: FormData) {
  return attempt(async () => {
    await fetchApi(API.CATEGORIES.IMAGE(id), { method: "PATCH", body: formData });
    refreshAll();
  }, "Errore nel caricamento dell'immagine");
}

// Foods -----------------------------------------------------------------------

export async function getFoods(): Promise<Food[]> {
  return fetchApi<Food[]>(`${API.FOODS.ALL}?include=ingredients`);
}

export async function createFood(data: CreateFoodInput) {
  return attempt(async () => {
    const r = await fetchApi<Food>(API.FOODS.ALL, json("POST", data));
    refreshAll();
    return r;
  }, "Errore nella creazione del piatto");
}

export async function updateFood(id: string, data: UpdateFoodInput) {
  return attempt(async () => {
    const r = await fetchApi<Food>(API.FOODS.BY_ID(id), json("PUT", data));
    refreshAll();
    return r;
  }, "Errore nel salvataggio del piatto");
}

export async function setFoodAvailability(id: string, available: boolean) {
  return attempt(async () => {
    const r = await fetchApi<Food>(API.FOODS.BY_ID(id), json("PATCH", { available }));
    refreshAll();
    return r;
  }, "Errore nell'aggiornamento della disponibilità");
}

export async function deleteFood(id: string) {
  return attempt(async () => {
    await fetchApi(API.FOODS.BY_ID(id), json("DELETE"));
    refreshAll();
  }, "Errore nell'eliminazione del piatto");
}

// Ingredients -----------------------------------------------------------------

export async function getIngredients(): Promise<Ingredient[]> {
  return fetchApi<Ingredient[]>(API.INGREDIENTS.ALL);
}

export async function createIngredient(data: CreateIngredientInput) {
  return attempt(async () => {
    const r = await fetchApi<Ingredient>(API.INGREDIENTS.ALL, json("POST", data));
    refreshAll();
    return r;
  }, "Errore nella creazione dell'ingrediente");
}

export async function updateIngredient(id: string, data: UpdateIngredientInput) {
  return attempt(async () => {
    const r = await fetchApi<Ingredient>(API.INGREDIENTS.BY_ID(id), json("PUT", data));
    refreshAll();
    return r;
  }, "Errore nel salvataggio dell'ingrediente");
}

export async function deleteIngredient(id: string) {
  return attempt(async () => {
    await fetchApi(API.INGREDIENTS.BY_ID(id), json("DELETE"));
    refreshAll();
  }, "Errore nell'eliminazione dell'ingrediente");
}

/** Light menu index for the global search: categories and dishes, names and ids only. */
export async function getMenuIndex() {
  return attempt(async () => {
    const cats = await getCategories(true);
    return cats.map((c) => ({ id: c.id, name: c.name, foods: (c.foods ?? []).map((f) => ({ id: f.id, name: f.name, available: f.available })) }));
  }, "Menu non disponibile");
}
