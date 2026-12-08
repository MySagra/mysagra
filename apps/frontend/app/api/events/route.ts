import { NextResponse } from "next/server";
import { getBackendSessionId, getSessionUser } from "@/lib/auth";

const API_URL = process.env.API_URL ?? "";

export const dynamic = "force-dynamic";

/**
 * Same-origin bridge to the backend SSE stream (cashier channel): the browser cannot send the
 * backend session cookie itself, so the panel subscribes here and the stream is piped through.
 */
export async function GET(req: Request) {
  const [user, sessionId] = await Promise.all([getSessionUser(), getBackendSessionId()]);
  if (!user || !sessionId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const lastEventId = req.headers.get("last-event-id");
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/events/cashier`, {
      headers: {
        Cookie: `mysagra_session=${sessionId}`,
        Accept: "text/event-stream",
        ...(lastEventId ? { "Last-Event-ID": lastEventId } : {}),
      },
      signal: req.signal,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "Backend unreachable" }, { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "Upstream error" }, { status: upstream.status || 502 });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
