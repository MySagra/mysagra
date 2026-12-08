import type { Metadata } from "next";
import { getSettings } from "@/actions/settings";
import { LoadError } from "@/components/common/load-error";
import { SettingsForm } from "@/components/manage/settings/settings-form";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Impostazioni" };

export default async function SettingsPage() {
  const settings = await settle(getSettings());
  if (!settings.ok) return <LoadError />;
  return <SettingsForm data={settings.value} />;
}
