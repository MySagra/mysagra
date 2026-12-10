"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";

/** Runs a server action in a transition and reports the outcome with a toast. */
export function useAction() {
  const [pending, start] = useTransition();
  const run = <T,>(fn: () => Promise<ActionResult<T>>, success?: string, after?: (data: T) => void) =>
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
