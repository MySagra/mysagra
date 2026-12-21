"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";

/**
 * Runs a server action in a transition. Errors always get a toast; a success gets one only when
 * its effect can't be seen on the page (something printed, for example).
 */
export function useAction() {
  const [pending, start] = useTransition();
  const run = <T,>(fn: () => Promise<ActionResult<T>>, after?: (data: T) => void, success?: string) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        const r = await fn();
        if (r.ok) {
          if (success) toast.success(success);
          after?.(r.data);
          resolve(true);
        } else {
          toast.error(r.error);
          resolve(false);
        }
      })
    );
  return { pending, run };
}
