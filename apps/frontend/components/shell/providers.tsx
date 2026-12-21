"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";

export function Providers({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <I18nProvider locale={locale}>
        <TooltipProvider delayDuration={300}>
          {children}
          {/* Under the top bar: at the bottom it would cover Save and the mode switch */}
          <Toaster position="top-center" offset={{ top: 68 }} mobileOffset={{ top: 68 }} />
        </TooltipProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
