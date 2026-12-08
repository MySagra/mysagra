import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsDataSchema } from "@mysagra/schemas";
import { getSetupStatus } from "@/actions/setup";
import { PrefsBar } from "@/components/shell/prefs-bar";
import { SetupWizard } from "@/components/welcome/setup-wizard";

export const metadata: Metadata = { title: "Benvenuto" };

export default async function WelcomePage() {
  if (!(await getSetupStatus())) redirect("/login");
  return (
    <main className="grid min-h-svh grid-rows-[1fr_auto] bg-background">
      <div className="flex items-center justify-center px-5 py-12">
        {/* Defaults from the shared schema: the wizard starts from the values the backend would apply */}
        <SetupWizard defaults={SettingsDataSchema.parse({})} />
      </div>
      <PrefsBar />
    </main>
  );
}
