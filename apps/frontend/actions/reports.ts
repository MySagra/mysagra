"use server";

import type { GroupInterval } from "@mysagra/schemas";
import { fetchApi } from "@/lib/api";
import { attempt } from "@/lib/action-result";
import { API } from "@/lib/endpoints";
import type { Report } from "@/lib/types";
import { json, refreshAll } from "./_shared";

export async function getReports(params: { from: string; to?: string; groupBy: GroupInterval }): Promise<Report[]> {
  const sp = new URLSearchParams({ from: params.from, groupBy: params.groupBy });
  if (params.to) sp.set("to", params.to);
  return fetchApi<Report[]>(`${API.REPORTS.ALL}?${sp.toString()}`);
}

export async function generalClosure(cashRegisterId: string, range?: { from: string; to?: string }) {
  return attempt(async () => {
    await fetchApi(API.REPORTS.GENERAL_CLOSURE, json("POST", { cashRegister: cashRegisterId, ...range }));
    refreshAll();
  }, "Chiusura non riuscita");
}
