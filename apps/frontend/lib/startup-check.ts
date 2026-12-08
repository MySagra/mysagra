import { log } from "@/lib/log";

/**
 * Node only, loaded by instrumentation.ts at server start. A panel with a missing or weak
 * AUTH_SECRET would sign sessions anyone could forge, and one without API_URL can't reach
 * the backend: it refuses to start and says why.
 */
export function checkEnvOrExit() {
  // `next build` loads instrumentation too, and the secrets are given only to the running container
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const problems: string[] = [];
  const secret = process.env.AUTH_SECRET;
  if (!secret) problems.push("AUTH_SECRET is not set");
  else if (secret.length < 32) problems.push("AUTH_SECRET is shorter than 32 characters");
  if (!process.env.API_URL) problems.push("API_URL is not set");

  if (problems.length) {
    log.error("startup.invalid_env", {
      problems,
      hint: "Set them in the environment (see .env.template). Generate a secret with: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"",
    });
    process.exit(1);
  }
  log.info("startup.ok", { apiUrl: process.env.API_URL });
}
