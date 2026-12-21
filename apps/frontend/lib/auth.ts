import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getAuthSecret } from "./auth-secret";
import type { AppRole } from "./types";

export const SESSION_COOKIE = "myamministratore_session";
export const USER_COOKIE = "myamministratore_user";

export interface SessionUser {
  userId: string;
  username: string;
  role: AppRole;
}

/** Mirrors the backend: sessions die at the next 07:00. */
export function getSessionMaxAge(): number {
  const now = new Date();
  const expires = new Date();
  expires.setHours(7, 0, 0, 0);
  if (now.getHours() >= 7) expires.setDate(expires.getDate() + 1);
  return Math.floor((expires.getTime() - now.getTime()) / 1000);
}

export async function signUserJwt(payload: SessionUser): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${getSessionMaxAge()}s`)
    .sign(getAuthSecret());
}

export async function verifyUserJwt(token: string): Promise<SessionUser> {
  const { payload } = await jwtVerify(token, getAuthSecret());
  return payload as unknown as SessionUser;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(USER_COOKIE)?.value;
  if (!token) return null;
  try {
    return await verifyUserJwt(token);
  } catch {
    return null;
  }
}

export async function getBackendSessionId(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** What each role may do in the panel; the backend enforces the same rules. */
export function can(role: AppRole | undefined) {
  return {
    edit: role === "admin" || role === "maintainer",
    /** Allestimento, the takings and the end of night: operators run the night from Servizio only. */
    manage: role === "admin" || role === "maintainer",
    toggleAvailability: role === "admin" || role === "maintainer" || role === "operator",
    manageUsers: role === "admin",
    delete: role === "admin",
    /** New categories, stations, printers, registers and displays (the backend allows them to admins only). */
    create: role === "admin",
    /** Settings, ordering hours, printers, promotions, users and API keys. */
    admin: role === "admin",
  };
}
