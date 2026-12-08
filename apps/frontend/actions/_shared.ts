import "server-only";
import { revalidatePath } from "next/cache";

/** The panel is small: any mutation refreshes every screen. */
export function refreshAll() {
  revalidatePath("/", "layout");
}

export const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});
