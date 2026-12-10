"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { setLocale } from "@/actions/auth";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { useMounted } from "@/hooks/use-mounted";

/** Footer of the screens without the app shell (login, first-run setup). */
export function PrefsBar() {
  const { t } = useI18n();
  return (
    <footer className="flex justify-center px-5 pb-6 text-sm text-muted-foreground">
      <a href="https://mysagra.com" target="_blank" rel="noreferrer" className="hover:text-foreground">
        {t.login.poweredBy}
      </a>
    </footer>
  );
}

/** Language and theme, in the account page. */
export function PreferenceControls() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [, start] = useTransition();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold">{t.shell.language}</p>
        <Segmented
          label={t.shell.language}
          value={locale}
          options={[
            { value: "it", label: "Italiano" },
            { value: "en", label: "English" },
          ]}
          onChange={(v) =>
            start(async () => {
              await setLocale(v as "it" | "en");
              router.refresh();
            })
          }
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold">{t.shell.theme}</p>
        <Segmented
          label={t.shell.theme}
          value={mounted ? (theme ?? "system") : "system"}
          options={[
            { value: "light", label: t.shell.themeLight, icon: <SunIcon className="size-4" /> },
            { value: "dark", label: t.shell.themeDark, icon: <MoonIcon className="size-4" /> },
            { value: "system", label: t.shell.themeSystem, icon: <MonitorIcon className="size-4" /> },
          ]}
          onChange={setTheme}
        />
      </div>
    </div>
  );
}

function Segmented({
  label,
  value,
  options,
  onChange,
  iconOnly,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; icon?: React.ReactNode }[];
  onChange: (v: string) => void;
  iconOnly?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-sm bg-panel p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={iconOnly ? o.label : undefined}
          title={iconOnly ? o.label : undefined}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex h-9 min-w-9 items-center justify-center gap-2 rounded-[6px] px-3 text-sm font-semibold transition-colors pointer-coarse:h-10",
            value === o.value ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {o.icon}
          {!iconOnly && o.label}
        </button>
      ))}
    </div>
  );
}
