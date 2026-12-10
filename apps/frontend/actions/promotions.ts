"use server";

import type { CreateDiscountCampaignInput, UpdateDiscountCampaignInput } from "@mysagra/schemas";
import { fetchApi } from "@/lib/api";
import { attempt } from "@/lib/action-result";
import { API } from "@/lib/endpoints";
import type { DiscountCampaign, DiscountCampaignWithCodes } from "@/lib/types";
import { json, refreshAll } from "./_shared";

export async function getCampaigns(): Promise<DiscountCampaign[]> {
  return fetchApi<DiscountCampaign[]>(API.DISCOUNT_CAMPAIGNS.ALL);
}

export async function getCampaignWithCodes(id: string) {
  return attempt(
    () => fetchApi<DiscountCampaignWithCodes>(`${API.DISCOUNT_CAMPAIGNS.BY_ID(id)}?include=codes`),
    "Campagna non trovata"
  );
}

/** Only the codes that can be redeemed now: what the PDF and the printer hand out. */
export async function getCampaignValidCodes(id: string) {
  return attempt(
    () => fetchApi<DiscountCampaignWithCodes>(`${API.DISCOUNT_CAMPAIGNS.BY_ID(id)}?include=codes&valid=true`),
    "Campagna non trovata"
  );
}

export async function createCampaign(data: CreateDiscountCampaignInput) {
  return attempt(async () => {
    const r = await fetchApi<DiscountCampaign>(API.DISCOUNT_CAMPAIGNS.ALL, json("POST", data));
    refreshAll();
    return r;
  }, "Errore nella creazione della campagna");
}

export async function updateCampaign(id: string, data: UpdateDiscountCampaignInput) {
  return attempt(async () => {
    const r = await fetchApi<DiscountCampaign>(API.DISCOUNT_CAMPAIGNS.BY_ID(id), json("PUT", data));
    refreshAll();
    return r;
  }, "Errore nel salvataggio della campagna");
}

export async function printCampaignCodes(id: string, printerId: string) {
  return attempt(async () => {
    await fetchApi(API.DISCOUNT_CAMPAIGNS.PRINT(id), json("PATCH", { printerId }));
  }, "Stampa dei codici non riuscita");
}
