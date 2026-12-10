"use client";

import { useRouter } from "next/navigation";
import { ServerCrashIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

export function LoadError() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-md bg-danger-soft text-danger">
        <ServerCrashIcon className="size-5" />
      </span>
      <h1 className="text-xl">{t.common.loadError}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t.common.loadErrorHint}</p>
      <Button className="mt-6" variant="outline" onClick={() => router.refresh()}>
        {t.common.reload}
      </Button>
    </div>
  );
}
