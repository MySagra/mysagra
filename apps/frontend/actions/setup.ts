"use server";

import type { z } from "zod";
import type { CreateSetupSchema } from "@mysagra/schemas";
import { API_URL } from "@/lib/api";
import { API } from "@/lib/endpoints";

export type CreateSetupInput = z.input<typeof CreateSetupSchema>;

export type SetupResult =
  | { ok: true }
  | { ok: false; error: "invalid_token" | "already_setup" | "too_many_attempts" | "invalid_data" | "generic"; message?: string };

/** true when the instance has no users yet and the first-run setup must be shown */
export async function getSetupStatus(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}${API.SETUP.STATUS}`, { cache: "no-store" });
    if (!response.ok) return false;
    const data = (await response.json()) as { required?: boolean };
    return data.required === true;
  } catch {
    return false;
  }
}

// Plain fetch: a 401 here means "wrong setup token", not an expired session
export async function runSetup(input: CreateSetupInput): Promise<SetupResult> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${API.SETUP.CREATE}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "generic" };
  }
  if (response.ok) return { ok: true };
  switch (response.status) {
    case 401:
      return { ok: false, error: "invalid_token" };
    case 409:
      return { ok: false, error: "already_setup" };
    case 429:
      return { ok: false, error: "too_many_attempts" };
    case 400: {
      const body = (await response.json().catch(() => null)) as { errors?: { message: string }[] } | null;
      return { ok: false, error: "invalid_data", message: body?.errors?.[0]?.message };
    }
    default:
      return { ok: false, error: "generic" };
  }
}
