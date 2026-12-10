import "server-only";
import { cookies, headers } from "next/headers";
import { dictionaries, LOCALE_COOKIE, resolveLocale } from "./index";

export async function getI18n() {
  const [c, h] = await Promise.all([cookies(), headers()]);
  const locale = resolveLocale(c.get(LOCALE_COOKIE)?.value, h.get("accept-language"));
  return { locale, t: dictionaries[locale] };
}
