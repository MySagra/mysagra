import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getSettings } from "@/actions/settings";
import { isWithinHours } from "@/lib/service-day";

/**
 * Opens the mode that fits the moment: the last one chosen on this device, otherwise
 * Servizio while the customer app is in its ordering hours (or in the evening), else Allestimento.
 */
export default async function Home() {
  const last = (await cookies()).get("mysagra-mode")?.value;
  if (last === "live" || last === "manage") redirect(`/${last}`);

  let live = false;
  try {
    const { settings } = await getSettings();
    const tz = settings.general.timezone;
    const { mode, opensAt, closesAt } = settings.ordering;
    live = mode === "SCHEDULE" ? isWithinHours(opensAt, closesAt, tz) : isWithinHours("17:00", "02:00", tz);
  } catch (error) {
    if (isRedirectError(error)) throw error;
  }
  redirect(live ? "/live" : "/manage");
}
