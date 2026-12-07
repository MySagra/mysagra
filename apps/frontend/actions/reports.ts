"use server";

import { fetchApi } from "@/lib/api";
import { API_ENDPOINTS } from "@/lib/api-types";
import { ActionResult, extractErrorMessage } from "@/lib/action-result";
import type { GroupInterval } from "@mysagra/schemas";
import { GetStatsResponseSchema, type GetStatsResponse } from "@/lib/api-schemas";

export async function getReports(params: {
  from: string;
  to?: string;
  groupBy: GroupInterval;
}): Promise<GetStatsResponse> {
  const searchParams = new URLSearchParams();
  searchParams.set("from", params.from);
  if (params.to) {
    searchParams.set("to", params.to);
  }
  searchParams.set("groupBy", params.groupBy);

  const endpoint = `${API_ENDPOINTS.REPORTS.ALL}?${searchParams.toString()}`;
  return fetchApi<GetStatsResponse>(endpoint, {}, GetStatsResponseSchema);
}

// Prints the closure on the default printer of the given cash register.
// Without a range it is the daily one (07:00 → now); without `to` the range ends now.
export async function generalClosure(
  cashRegisterId: string,
  range?: { from: string; to?: string }
): Promise<ActionResult<void>> {
  try {
    await fetchApi(API_ENDPOINTS.REPORTS.GENERAL_CLOSURE, {
      method: "POST",
      body: JSON.stringify({ cashRegister: cashRegisterId, ...range }),
    });
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error, "Errore durante la chiusura") };
  }
}
