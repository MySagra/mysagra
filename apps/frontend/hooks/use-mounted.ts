"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** false during SSR and hydration, true afterwards (for values only the browser knows). */
export function useMounted() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
