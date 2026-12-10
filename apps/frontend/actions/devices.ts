"use server";

import type {
  CreateCashRegisterInput,
  CreateDisplayInput,
  CreatePrinterInput,
  UpdateCashRegisterInput,
  UpdateDisplayInput,
  UpdatePrinterInput,
} from "@mysagra/schemas";
import { fetchApi } from "@/lib/api";
import { attempt } from "@/lib/action-result";
import { API } from "@/lib/endpoints";
import type { CashRegister, Display, Printer, Station } from "@/lib/types";
import { json, refreshAll } from "./_shared";

const mutate = <T>(endpoint: string, method: string, body: unknown, fallback: string) =>
  attempt(async () => {
    const r = await fetchApi<T>(endpoint, json(method, body));
    refreshAll();
    return r;
  }, fallback);

// Stations
export async function getStations(): Promise<Station[]> {
  return fetchApi<Station[]>(`${API.STATIONS.ALL}?include=categories`);
}
export const createStation = async (data: { name: string }) =>
  mutate<Station>(API.STATIONS.ALL, "POST", data, "Errore nella creazione della postazione");
export const updateStation = async (id: string, data: { name: string }) =>
  mutate<Station>(API.STATIONS.BY_ID(id), "PUT", data, "Errore nel salvataggio della postazione");
export const deleteStation = async (id: string) =>
  mutate<void>(API.STATIONS.BY_ID(id), "DELETE", undefined, "Errore nell'eliminazione della postazione");

// Printers
export async function getPrinters(): Promise<Printer[]> {
  return fetchApi<Printer[]>(API.PRINTERS.ALL);
}
export const createPrinter = async (data: CreatePrinterInput) =>
  mutate<Printer>(API.PRINTERS.ALL, "POST", data, "Errore nella creazione della stampante");
export const updatePrinter = async (id: string, data: UpdatePrinterInput) =>
  mutate<Printer>(API.PRINTERS.BY_ID(id), "PUT", data, "Errore nel salvataggio della stampante");
export const deletePrinter = async (id: string) =>
  mutate<void>(API.PRINTERS.BY_ID(id), "DELETE", undefined, "Errore nell'eliminazione della stampante");

// Cash registers
export async function getCashRegisters(): Promise<CashRegister[]> {
  return fetchApi<CashRegister[]>(`${API.CASH_REGISTERS.ALL}?include=printer`);
}
export const createCashRegister = async (data: CreateCashRegisterInput) =>
  mutate<CashRegister>(API.CASH_REGISTERS.ALL, "POST", data, "Errore nella creazione della cassa");
export const updateCashRegister = async (id: string, data: UpdateCashRegisterInput) =>
  mutate<CashRegister>(API.CASH_REGISTERS.BY_ID(id), "PUT", data, "Errore nel salvataggio della cassa");
export const setCashRegisterEnabled = async (id: string, enabled: boolean) =>
  mutate<CashRegister>(API.CASH_REGISTERS.BY_ID(id), "PATCH", { enabled }, "Errore nell'aggiornamento della cassa");
export const deleteCashRegister = async (id: string) =>
  mutate<void>(API.CASH_REGISTERS.BY_ID(id), "DELETE", undefined, "Errore nell'eliminazione della cassa");

// Displays
export async function getDisplays(): Promise<Display[]> {
  return fetchApi<Display[]>(API.DISPLAYS.ALL);
}
export const createDisplay = async (data: CreateDisplayInput) =>
  mutate<Display>(API.DISPLAYS.ALL, "POST", data, "Errore nella creazione dello schermo");
export const updateDisplay = async (id: string, data: UpdateDisplayInput) =>
  mutate<Display>(API.DISPLAYS.BY_ID(id), "PUT", data, "Errore nel salvataggio dello schermo");
export const deleteDisplay = async (id: string) =>
  mutate<void>(API.DISPLAYS.BY_ID(id), "DELETE", undefined, "Errore nell'eliminazione dello schermo");

/** Assigns categories to a station (and frees the ones taken away) with one PATCH per change. */
export async function setStationCategories(stationId: string, add: string[], remove: string[]) {
  return attempt(async () => {
    await Promise.all([
      ...add.map((id) => fetchApi(`/v1/categories/${id}`, json("PATCH", { stationId }))),
      ...remove.map((id) => fetchApi(`/v1/categories/${id}`, json("PATCH", { stationId: null }))),
    ]);
    refreshAll();
  }, "Errore nell'assegnazione delle categorie");
}
