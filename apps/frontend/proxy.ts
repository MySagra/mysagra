import { jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSecret } from "./lib/auth-secret";

const USER_COOKIE = "myamministratore_user";

async function getRole(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get(USER_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    return (payload as { role?: string }).role ?? null;
  } catch {
    return null;
  }
}

// Once the first-run setup is done it can't be undone, so stop asking the backend
let setupDone = false;

async function isSetupRequired(): Promise<boolean> {
  if (setupDone) return false;
  try {
    const response = await fetch(`${process.env.API_URL}/v1/setup/status`, { cache: "no-store" });
    if (!response.ok) return false;
    const { required } = (await response.json()) as { required?: boolean };
    if (!required) setupDone = true;
    return required === true;
  } catch {
    return false; // backend unreachable: the pages show their own errors
  }
}

/** Sections an operator can open (read-only, plus sold-out toggles in Serata). */
/** The backend serves these to admins only. */
const ADMIN_ONLY = ["/manage/promotions", "/manage/access"];
const OPERATOR_ALLOWED = ["/live", "/manage", "/manage/orders", "/manage/menu", "/manage/kitchen", "/manage/registers", "/manage/account"];

export default async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isPage = req.method === "GET" || req.method === "HEAD";
  const isWelcome = pathname === "/welcome";

  if (await isSetupRequired()) {
    return isWelcome || !isPage ? NextResponse.next() : NextResponse.redirect(new URL("/welcome", req.nextUrl.origin));
  }

  const role = await getRole(req);
  const isApp = pathname === "/" || pathname.startsWith("/live") || pathname.startsWith("/manage");

  if (isWelcome && isPage) {
    return NextResponse.redirect(new URL(role ? "/" : "/login", req.nextUrl.origin));
  }

  if (isApp && !role) {
    const url = new URL("/login", req.nextUrl.origin);
    if (pathname !== "/") url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  if (pathname === "/login" && role) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }

  if (isPage && role === "operator" && isApp && pathname !== "/") {
    const ok = OPERATOR_ALLOWED.some((p) => pathname === p || pathname.startsWith(p + "/"));
    if (!ok) return NextResponse.redirect(new URL("/manage", req.nextUrl.origin));
  }

  if (isPage && role !== "admin" && ADMIN_ONLY.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.redirect(new URL("/manage", req.nextUrl.origin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/live/:path*", "/manage/:path*", "/login", "/welcome"],
};
