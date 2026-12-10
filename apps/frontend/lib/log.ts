/*
 * Server log: one line per event on stdout/stderr, read with `docker logs`.
 * Production writes JSON (easy to filter or ship elsewhere), development a short readable line.
 * Never pass request bodies, passwords, tokens or customer data in `fields`.
 */

type Level = "info" | "warn" | "error";
type Fields = Record<string, unknown>;

const json = process.env.NODE_ENV === "production";

function write(level: Level, event: string, fields: Fields = {}) {
  const out = level === "info" ? console.log : level === "warn" ? console.warn : console.error;
  if (json) {
    out(JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }));
    return;
  }
  const rest = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(" ");
  out(`[${level}] ${event}${rest ? ` ${rest}` : ""}`);
}

export const log = {
  info: (event: string, fields?: Fields) => write("info", event, fields),
  warn: (event: string, fields?: Fields) => write("warn", event, fields),
  error: (event: string, fields?: Fields) => write("error", event, fields),
};

/** Message and stack of anything thrown, without the rest of the object. */
export function errorFields(error: unknown): Fields {
  if (error instanceof Error) {
    const digest = (error as Error & { digest?: string }).digest;
    return { error: error.message, name: error.name, digest, stack: error.stack };
  }
  return { error: String(error) };
}

/** A URL or path without its query string: searches can hold customer names. */
export function pathOnly(url: string) {
  return url.split("?")[0];
}
