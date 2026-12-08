import "server-only";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { getBackendSessionId } from "@/lib/auth";
import { log, pathOnly } from "@/lib/log";

export const API_URL = process.env.API_URL || "";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

/**
 * Server-side call to the MySagra backend. Forwards the backend session cookie,
 * sends 401/403 to the force-logout route and throws ApiError on other failures.
 */
export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  schema?: z.ZodType<T>
): Promise<T> {
  const sessionId = await getBackendSessionId();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
    ...(sessionId ? { Cookie: `mysagra_session=${sessionId}` } : {}),
  };
  if (options.body instanceof FormData) delete headers["Content-Type"];

  const method = options.method ?? "GET";
  const path = pathOnly(endpoint);
  const started = Date.now();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, { ...options, headers, cache: "no-store" });
  } catch (error) {
    // Network level: the backend is down, restarting or API_URL is wrong
    const cause = (error as { cause?: { code?: string } }).cause?.code;
    log.error("api.unreachable", { method, path, cause, error: (error as Error).message, ms: Date.now() - started });
    throw new ApiError("Il server non risponde. Riprova tra poco.", 503);
  }
  const ms = Date.now() - started;

  // 401: the session is gone. 403 is only a missing permission: the caller shows it, the user stays signed in
  if (response.status === 401) {
    redirect("/api/auth/force-logout?reason=expired");
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const message = error.message || error.error || `HTTP ${response.status}`;
    // 5xx is the backend failing, 4xx a request it refused (validation, permission, conflict)
    (response.status >= 500 ? log.error : log.warn)("api.failed", { method, path, status: response.status, ms, message });
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return {} as T;

  const data = await response.json();
  if (schema) {
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    log.warn("api.unexpected_shape", { method, path, issues: result.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`) });
  }
  return data as T;
}
