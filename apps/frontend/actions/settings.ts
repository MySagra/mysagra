"use server";

import type { UpdateSettings } from "@mysagra/schemas";
import { fetchApi } from "@/lib/api";
import { attempt } from "@/lib/action-result";
import { API } from "@/lib/endpoints";
import type { SagraSettings } from "@/lib/types";
import { json, refreshAll } from "./_shared";

export async function getSettings(): Promise<SagraSettings> {
  return fetchApi<SagraSettings>(API.SETTINGS);
}

export async function updateSettings(data: UpdateSettings) {
  return attempt(async () => {
    const r = await fetchApi<SagraSettings>(API.SETTINGS, json("PUT", data));
    refreshAll();
    return r;
  }, "Errore nel salvataggio delle impostazioni");
}

export async function uploadReceiptLogo(formData: FormData) {
  return attempt(async () => {
    const r = await fetchApi<SagraSettings>(`${API.SETTINGS}/logo`, { method: "PATCH", body: formData });
    refreshAll();
    return r;
  }, "Errore nel caricamento del logo");
}

export async function deleteReceiptLogo() {
  return attempt(async () => {
    const r = await fetchApi<SagraSettings>(`${API.SETTINGS}/logo`, json("DELETE"));
    refreshAll();
    return r;
  }, "Errore nella rimozione del logo");
}
