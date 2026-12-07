"use server";

import { fetchApi } from "@/lib/api";
import {
  API_ENDPOINTS,
  CreateDiscountCampaignRequest,
  DiscountCampaignRequest,
} from "@/lib/api-types";
import { DiscountCampaign, DiscountCampaignSchema } from "@/lib/api-schemas";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionResult, extractErrorMessage } from "@/lib/action-result";

export async function getDiscountCampaigns(): Promise<DiscountCampaign[]> {
  return fetchApi<DiscountCampaign[]>(
    API_ENDPOINTS.DISCOUNT_CAMPAIGNS.ALL,
    {},
    z.array(DiscountCampaignSchema)
  );
}

export async function getDiscountCampaignWithCodes(
  id: string
): Promise<ActionResult<DiscountCampaign>> {
  try {
    const result = await fetchApi<DiscountCampaign>(
      `${API_ENDPOINTS.DISCOUNT_CAMPAIGNS.BY_ID(id)}?include=codes`,
      {},
      DiscountCampaignSchema
    );
    return { ok: true, data: result };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error, "Errore nel caricamento dei codici") };
  }
}

export async function createDiscountCampaign(
  data: CreateDiscountCampaignRequest
): Promise<ActionResult<DiscountCampaign>> {
  try {
    const result = await fetchApi<DiscountCampaign>(
      API_ENDPOINTS.DISCOUNT_CAMPAIGNS.ALL,
      {
        method: "POST",
        body: JSON.stringify(data),
      },
      DiscountCampaignSchema
    );
    revalidatePath("/dashboard/discounts");
    return { ok: true, data: result };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error, "Errore nella creazione della campagna") };
  }
}

export async function updateDiscountCampaign(
  id: string,
  data: DiscountCampaignRequest
): Promise<ActionResult<DiscountCampaign>> {
  try {
    const result = await fetchApi<DiscountCampaign>(
      API_ENDPOINTS.DISCOUNT_CAMPAIGNS.BY_ID(id),
      {
        method: "PUT",
        body: JSON.stringify(data),
      },
      DiscountCampaignSchema
    );
    revalidatePath("/dashboard/discounts");
    return { ok: true, data: result };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error, "Errore nell'aggiornamento della campagna") };
  }
}

export async function printDiscountCodes(
  id: string,
  printerId: string
): Promise<ActionResult<void>> {
  try {
    await fetchApi(API_ENDPOINTS.DISCOUNT_CAMPAIGNS.PRINT(id), {
      method: "PATCH",
      body: JSON.stringify({ printerId }),
    });
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error, "Errore nell'invio dei codici alla stampante") };
  }
}
