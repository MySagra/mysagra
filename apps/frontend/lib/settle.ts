import { isRedirectError } from "next/dist/client/components/redirect-error";

export type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };

/** Lets one failing request degrade its own panel instead of the whole page. Redirects still propagate. */
export async function settle<T>(p: Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, value: await p };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return { ok: false, error };
  }
}
