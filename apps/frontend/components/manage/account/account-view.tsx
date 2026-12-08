"use client";

import { useState } from "react";
import { LaptopIcon, SmartphoneIcon, TabletIcon } from "lucide-react";
import { patchUser, revokeSession } from "@/actions/access";
import { Avatar } from "@/components/common/avatar";
import { Field } from "@/components/common/field";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { PreferenceControls } from "@/components/shell/prefs-bar";
import { useSagra } from "@/components/shell/sagra-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { BackendSession } from "@/lib/types";

/** A readable device name from a user agent, good enough to recognise your own phone. */
function describeAgent(ua: string | null) {
  if (!ua) return null;
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : null;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : null;
  const kind = /iPad|Tablet/.test(ua) ? "tablet" : /Mobile|iPhone|Android/.test(ua) ? "phone" : "desktop";
  return { label: [browser, os].filter(Boolean).join(" · ") || ua.slice(0, 40), kind } as const;
}

export function AccountView({
  userId,
  sessions,
  currentId,
  sessionsFailed,
}: {
  userId: string;
  sessions: BackendSession[];
  currentId: string | null;
  sessionsFailed: boolean;
}) {
  const { t, locale } = useI18n();
  const { user, settings } = useSagra();
  const a = t.account;
  const { pending, run } = useAction();
  const [pw, setPw] = useState({ next: "", confirm: "" });
  const [error, setError] = useState<{ next?: string; confirm?: string }>({});
  const df = new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", { timeZone: settings.general.timezone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const change = () => {
    const e: typeof error = {};
    if (pw.next.length < 8) e.next = t.access.user.passwordShort;
    else if (pw.next !== pw.confirm) e.confirm = a.mismatch;
    setError(e);
    if (Object.keys(e).length) return;
    // The backend closes every session after a password change: the next request signs us out
    run(() => patchUser(userId, { password: pw.next }), a.changed, () => setPw({ next: "", confirm: "" }));
  };

  return (
    <PageBody>
      <PageHeader title={a.title} description={a.subtitle} />
      <div className="mt-6 grid max-w-3xl gap-5">
        <section className="flex items-center gap-4 rounded-lg border border-border bg-card p-5">
          <Avatar name={user.username} size="xl" />
          <div>
            <p className="font-heading text-lg font-bold">{user.username}</p>
            <p className="text-sm text-muted-foreground">
              {a.role}: {t.roles[user.role]}
            </p>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card">
          <header className="border-b border-border px-5 py-4 sm:px-6">
            <h2 className="text-lg">{a.preferences}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{a.preferencesHint}</p>
          </header>
          <div className="px-5 py-5 sm:px-6">
            <PreferenceControls />
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card">
          <header className="border-b border-border px-5 py-4 sm:px-6">
            <h2 className="text-lg">{a.password}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{a.passwordHint}</p>
          </header>
          <form
            className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6"
            onSubmit={(e) => {
              e.preventDefault();
              change();
            }}
          >
            <input type="text" name="username" autoComplete="username" value={user.username} readOnly hidden />
            <Field label={a.current} htmlFor="acc-new" hint={t.access.user.passwordHint} error={error.next}>
              <Input id="acc-new" type="password" autoComplete="new-password" maxLength={72} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </Field>
            <Field label={a.confirm} htmlFor="acc-confirm" error={error.confirm}>
              <Input id="acc-confirm" type="password" autoComplete="new-password" maxLength={72} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" variant="ink" disabled={pending || !pw.next || !userId}>
                {a.change}
              </Button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <header className="border-b border-border px-5 py-4 sm:px-6">
            <h2 className="text-lg">{a.sessions}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{a.sessionsHint}</p>
          </header>
          {sessionsFailed ? (
            <p className="px-6 py-6 text-sm text-muted-foreground">{t.common.loadError}</p>
          ) : (
            <ul>
              {sessions.map((s) => {
                const d = describeAgent(s.userAgent);
                const Icon = d?.kind === "phone" ? SmartphoneIcon : d?.kind === "tablet" ? TabletIcon : LaptopIcon;
                const current = s.sessionId === currentId;
                return (
                  <li key={s.sessionId} className="flex flex-wrap items-center gap-3 border-t border-border px-5 py-3.5 first:border-t-0 sm:px-6">
                    <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-panel">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold">{d?.label ?? a.unknownDevice}</span>
                        {current && <Badge variant="success">{a.thisDevice}</Badge>}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {fill(a.started, { when: df.format(new Date(s.createdAt)) })} · {fill(a.expires, { when: df.format(new Date(s.expiresAt)) })}
                      </span>
                    </span>
                    {!current && (
                      <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => revokeSession(s.sessionId), a.revoked)}>
                        {a.revoke}
                      </Button>
                    )}
                  </li>
                );
              })}
              {sessions.filter((s) => s.sessionId !== currentId).length === 0 && <li className="border-t border-border px-6 py-4 text-sm text-muted-foreground">{a.none}</li>}
            </ul>
          )}
        </section>
      </div>
    </PageBody>
  );
}
