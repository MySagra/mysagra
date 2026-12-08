import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { SettingsDataSchema } from "@mysagra/schemas";
import { getSettings } from "@/actions/settings";
import { AppShell } from "@/components/shell/app-shell";
import { SagraProvider } from "@/components/shell/sagra-context";
import { can, getSessionUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  // Currency, time zone and ordering hours for every screen; defaults when the server can't answer
  let sagraName = "MySagra";
  let settings = SettingsDataSchema.parse({});
  try {
    const s = await getSettings();
    sagraName = s.sagra.name;
    settings = s.settings;
  } catch (error) {
    if (isRedirectError(error)) throw error;
  }

  return (
    <SagraProvider
      value={{ sagraName, settings, user: { username: user.username, role: user.role }, can: can(user.role) }}
    >
      <AppShell>{children}</AppShell>
    </SagraProvider>
  );
}
