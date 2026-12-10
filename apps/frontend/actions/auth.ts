"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL } from "@/lib/api";
import { getSessionMaxAge, SESSION_COOKIE, signUserJwt, USER_COOKIE } from "@/lib/auth";
import { API } from "@/lib/endpoints";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n";
import type { AppRole } from "@/lib/types";

export type LoginResult = { ok: true } | { ok: false; error: "invalid_credentials" | "role_not_allowed" | "unreachable" };

export async function login(username: string, password: string): Promise<LoginResult> {
  let response: Response;
  try {
    const userAgent = (await headers()).get("user-agent");
    response = await fetch(`${API_URL}${API.AUTH.LOGIN}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(userAgent ? { "user-agent": userAgent } : {}) },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "unreachable" };
  }
  if (!response.ok) return { ok: false, error: "invalid_credentials" };

  // The backend session id travels in its Set-Cookie header; keep it in our own httpOnly cookie
  let sessionId: string | undefined;
  for (const raw of response.headers.getSetCookie()) {
    if (raw.startsWith("mysagra_session=")) {
      sessionId = raw.split(";")[0].split("=").slice(1).join("=");
      break;
    }
  }

  const data = (await response.json()) as { userId: string | number; username: string; role: string };
  const role = data.role as AppRole;
  if (role !== "admin" && role !== "maintainer" && role !== "operator") {
    return { ok: false, error: "role_not_allowed" };
  }

  const maxAge = getSessionMaxAge();
  const secure = process.env.NODE_ENV === "production";
  const store = await cookies();
  if (sessionId) {
    store.set(SESSION_COOKIE, sessionId, { httpOnly: true, sameSite: "lax", path: "/", secure, maxAge });
  }
  const jwt = await signUserJwt({ userId: String(data.userId), username: data.username, role });
  store.set(USER_COOKIE, jwt, { httpOnly: true, sameSite: "lax", path: "/", secure, maxAge });
  return { ok: true };
}

/**
 * Signing out on purpose: close the backend session and clear ours here, then go straight to
 * /login. Going through /api/auth/force-logout made the page left behind refresh without a
 * session, hit a 401 and land on "session expired".
 */
export async function logout() {
  const store = await cookies();
  const sessionId = store.get(SESSION_COOKIE)?.value;
  try {
    await fetch(`${API_URL}${API.AUTH.LOGOUT}`, {
      method: "POST",
      headers: sessionId ? { Cookie: `mysagra_session=${sessionId}` } : {},
      cache: "no-store",
    });
  } catch {
    // Backend unreachable: clear our cookies anyway, the session expires on its own
  }
  store.delete(SESSION_COOKIE);
  store.delete(USER_COOKIE);
  redirect("/login");
}

export async function setLocale(locale: Locale) {
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
