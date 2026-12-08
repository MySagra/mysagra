import { isRedirectError } from "next/dist/client/components/redirect-error";
import { ApiError } from "@/lib/api";
import { errorFields, log } from "@/lib/log";

/**
 * Result of a mutating server action. In production Next strips thrown error messages,
 * so actions return the message instead of throwing it.
 */
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };

/** Runs a mutation and turns any failure into { ok: false } (redirects still propagate). */
export async function attempt<T>(fn: () => Promise<T>, fallback: string): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    // Backend refusals are logged by fetchApi; anything else is a bug in the panel itself
    if (!(error instanceof ApiError)) log.error("action.failed", { fallback, ...errorFields(error) });
    const message = error instanceof Error && error.message ? error.message : fallback;
    return { ok: false, error: message };
  }
}
