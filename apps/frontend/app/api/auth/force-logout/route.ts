import { NextResponse } from "next/server";
import { getBackendSessionId, SESSION_COOKIE, USER_COOKIE } from "@/lib/auth";

const API_URL = process.env.API_URL || "";

export async function GET(req: Request) {
  // Block cross-site triggered logouts (e.g. <img src=".../force-logout">): only same-origin
  // navigations may clear the session. Absent header (very old browsers) is allowed.
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const sessionId = await getBackendSessionId();
  const reason = url.searchParams.get("reason");
  const skipLogout = url.searchParams.has("skip-logout");

  if (!skipLogout) {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        headers: sessionId ? { Cookie: `mysagra_session=${sessionId}` } : {},
      });
    } catch {
      // Ignore — proceed with cookie cleanup regardless
    }
  }

  // Relative Location: back to /login on whatever host the browser used (localhost, LAN IP,
  // the public domain behind a proxy), never an address the server guesses.
  const loginPath = reason
    ? `/login?${new URLSearchParams({ reason })}`
    : "/login";

  const response = new NextResponse(null, {
    status: 307,
    headers: { Location: loginPath },
  });

  response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0, expires: new Date(0) });
  response.cookies.set(USER_COOKIE, "", { path: "/", maxAge: 0, expires: new Date(0) });

  return response;
}
