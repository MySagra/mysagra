"use client";

import { createContext, useContext, useMemo } from "react";
import type { SettingsData } from "@mysagra/schemas";
import type { AppRole } from "@/lib/types";
import { formatMoney, formatTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

interface SagraContextValue {
  sagraName: string;
  settings: SettingsData;
  user: { username: string; role: AppRole };
  can: ReturnType<typeof import("@/lib/auth").can>;
}

const SagraContext = createContext<SagraContextValue | null>(null);

export function SagraProvider({ value, children }: { value: SagraContextValue; children: React.ReactNode }) {
  return <SagraContext.Provider value={value}>{children}</SagraContext.Provider>;
}

export function useSagra() {
  const ctx = useContext(SagraContext);
  if (!ctx) throw new Error("useSagra outside SagraProvider");
  return ctx;
}

/** Money and time in the sagra currency and time zone. */
export function useFormat() {
  const { settings } = useSagra();
  const { locale } = useI18n();
  return useMemo(
    () => ({
      money: (v: string | number | null | undefined) => formatMoney(v, settings.general.currency, locale),
      time: (iso: string | Date) => formatTime(iso, settings.general.timezone, locale),
    }),
    [settings.general.currency, settings.general.timezone, locale]
  );
}
