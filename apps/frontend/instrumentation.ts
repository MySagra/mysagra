import type { Instrumentation } from "next";

/** Runs once when the server starts: no valid environment, no panel. */
export async function register() {
  // Node only: the Edge bundle never sees the check (it calls process.exit)
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkEnvOrExit } = await import("@/lib/startup-check");
    checkEnvOrExit();
  }
}

/** Every error thrown while rendering a page, running an action or a route handler. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  // The browser left mid-page (navigation, closed tab): not a fault of the panel
  if (error instanceof Error && error.message.includes("destination stream closed early")) return;
  const { log, errorFields, pathOnly } = await import("@/lib/log");
  log.error("request.failed", {
    method: request.method,
    path: pathOnly(request.path),
    route: context.routePath,
    kind: context.routeType,
    source: context.renderSource,
    ...errorFields(error),
  });
};
