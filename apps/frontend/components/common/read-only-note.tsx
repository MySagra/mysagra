"use client";

import { EyeIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";

export function ReadOnlyNote() {
  const { t } = useI18n();
  return (
    <p className="flex items-center gap-2 rounded-md bg-panel px-4 py-3 text-sm text-muted-foreground">
      <EyeIcon className="size-4 shrink-0" />
      {t.common.readOnlyHint}
    </p>
  );
}
