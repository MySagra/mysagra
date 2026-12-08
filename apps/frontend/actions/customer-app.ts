"use server";

import { fetchApi } from "@/lib/api";
import { attempt } from "@/lib/action-result";
import { API } from "@/lib/endpoints";
import type { Banner, OrderInstruction } from "@/lib/types";
import { json, refreshAll } from "./_shared";

export type BannerInput = Omit<Banner, "id" | "image">;

export async function getBanners(): Promise<Banner[]> {
  const list = await fetchApi<Banner[]>(API.BANNERS.ALL);
  return [...list].sort((a, b) => a.position - b.position);
}

export async function saveBanner(id: string | null, data: BannerInput) {
  return attempt(async () => {
    const r = await fetchApi<Banner>(id ? API.BANNERS.BY_ID(id) : API.BANNERS.ALL, json(id ? "PUT" : "POST", data));
    refreshAll();
    return r;
  }, "Errore nel salvataggio del banner");
}

export async function uploadBannerImage(id: string, formData: FormData) {
  return attempt(async () => {
    await fetchApi(API.BANNERS.IMAGE(id), { method: "PATCH", body: formData });
    refreshAll();
  }, "Errore nel caricamento dell'immagine");
}

export async function deleteBanner(id: string) {
  return attempt(async () => {
    await fetchApi(API.BANNERS.BY_ID(id), json("DELETE"));
    refreshAll();
  }, "Errore nell'eliminazione del banner");
}

export async function getOrderInstructions(): Promise<OrderInstruction[]> {
  const list = await fetchApi<OrderInstruction[]>(API.ORDER_INSTRUCTIONS.ALL);
  return [...list].sort((a, b) => a.position - b.position);
}

export async function saveOrderInstruction(id: string | null, data: { text: string; position: number }) {
  return attempt(async () => {
    const r = await fetchApi<OrderInstruction>(
      id ? API.ORDER_INSTRUCTIONS.BY_ID(id) : API.ORDER_INSTRUCTIONS.ALL,
      json(id ? "PUT" : "POST", data)
    );
    refreshAll();
    return r;
  }, "Errore nel salvataggio dell'istruzione");
}

export async function deleteOrderInstruction(id: string) {
  return attempt(async () => {
    await fetchApi(API.ORDER_INSTRUCTIONS.BY_ID(id), json("DELETE"));
    refreshAll();
  }, "Errore nell'eliminazione dell'istruzione");
}

/** Writes new positions for a reordered list, one PUT per changed item. */
export async function reorderOrderInstructions(items: { id: string; text: string }[]) {
  return attempt(async () => {
    await Promise.all(
      items.map((it, position) => fetchApi(API.ORDER_INSTRUCTIONS.BY_ID(it.id), json("PUT", { text: it.text, position })))
    );
    refreshAll();
  }, "Errore nel salvataggio dell'ordine");
}

export async function reorderBanners(items: Banner[]) {
  return attempt(async () => {
    await Promise.all(
      items.map((b, position) => {
        const { id, image, ...rest } = b;
        void image;
        return fetchApi(API.BANNERS.BY_ID(id), json("PUT", { ...rest, position }));
      })
    );
    refreshAll();
  }, "Errore nel salvataggio dell'ordine");
}
