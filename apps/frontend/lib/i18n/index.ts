import { it } from "./it";
import { en } from "./en";

export type Locale = "it" | "en";
export const LOCALES: Locale[] = ["it", "en"];
export const LOCALE_COOKIE = "mysagra-locale";

type Widen<T> = T extends string ? string : T extends (...a: never[]) => unknown ? T : { [K in keyof T]: Widen<T[K]> };
export type Dict = Widen<typeof it>;

export const dictionaries: Record<Locale, Dict> = { it, en };

export function resolveLocale(cookie?: string | null, acceptLanguage?: string | null): Locale {
  if (cookie === "it" || cookie === "en") return cookie;
  const lang = acceptLanguage?.toLowerCase() ?? "";
  if (lang.startsWith("en")) return "en";
  return "it";
}

/** Fills {name} placeholders. */
export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? `{${k}}`));
}
