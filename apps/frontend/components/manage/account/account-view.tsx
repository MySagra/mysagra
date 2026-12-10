"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { KeyRoundIcon, LaptopIcon, MonitorSmartphoneIcon, PaletteIcon, SmartphoneIcon, TabletIcon } from "lucide-react";
import { patchUser, revokeSession } from "@/actions/access";
import { Avatar } from "@/components/common/avatar";
import { DetailCard } from "@/components/common/detail-card";
import { Field } from "@/components/common/field";
import { ListDetail, ListPanel } from "@/components/common/list-detail";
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
import { cn } from "@/lib/utils";

/** The sections of the account page, in list order (also the ?section= values). */
const SECTIONS = ["preferences", "password", "sessions"] as const;
type Section = (typeof SECTIONS)[number];

const ICONS: Record<Section, React.ComponentType<{ className?: string }>> = {
  preferences: PaletteIcon,
  password: KeyRoundIcon,
  sessions: MonitorSmartphoneIcon,
};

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
  // Switching section only rewrites the URL: a half-typed password stays, and the address still opens the same section
  const params = useSearchParams();
  const section = SECTIONS.find((id) => id === params.get("section")) ?? null;
  const current = section ?? "preferences";
  const open = (e: React.MouseEvent<HTMLAnchorElement>, id: Section) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    window.history.pushState(null, "", `/manage/account?section=${id}`);
  };
  const meta: Record<Section, { title: string; hint: string }> = {
    preferences: { title: a.preferences, hint: a.preferencesHint },
    password: { title: a.password, hint: a.passwordHint },
    sessions: { title: a.sessions, hint: a.sessionsHint },
  };
  const others = sessions.filter((s) => s.sessionId !== currentId).length;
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

  const body: Record<Section, React.ReactNode> = {
    preferences: <PreferenceControls />,
    password: (
      <form
        id="account-password"
        className="grid gap-4 sm:grid-cols-2"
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
      </form>
    ),
    sessions: sessionsFailed ? (
      <p className="text-sm text-muted-foreground">{t.common.loadError}</p>
    ) : (
      <ul className="-mx-5 -my-6 sm:-mx-6">
        {sessions.map((s) => {
          const d = describeAgent(s.userAgent);
          const Icon = d?.kind === "phone" ? SmartphoneIcon : d?.kind === "tablet" ? TabletIcon : LaptopIcon;
          const isCurrent = s.sessionId === currentId;
          return (
            <li key={s.sessionId} className="flex flex-wrap items-center gap-3 border-t border-border px-5 py-3.5 first:border-t-0 sm:px-6">
              <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-panel">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold">{d?.label ?? a.unknownDevice}</span>
                  {isCurrent && <Badge variant="success">{a.thisDevice}</Badge>}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {fill(a.started, { when: df.format(new Date(s.createdAt)) })} · {fill(a.expires, { when: df.format(new Date(s.expiresAt)) })}
                </span>
              </span>
              {!isCurrent && (
                <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => revokeSession(s.sessionId), a.revoked)}>
                  {a.revoke}
                </Button>
              )}
            </li>
          );
        })}
        {others === 0 && <li className="border-t border-border px-5 py-4 text-sm text-muted-foreground sm:px-6">{a.none}</li>}
      </ul>
    ),
  };

  return (
    <PageBody>
      <PageHeader title={a.title} description={a.subtitle} />
      <div className="mt-6">
        <ListDetail
          hasSelection={!!section}
          backHref="/manage/account"
          listWidth="lg:w-[18rem]"
          list={
            <ListPanel>
              {/* Who is signed in, above the sections */}
              <div className="flex items-center gap-3 border-b border-border px-4 py-4">
                <Avatar name={user.username} size="lg" />
                <div className="min-w-0">
                  <p className="truncate font-heading font-bold">{user.username}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {a.role}: {t.roles[user.role]}
                  </p>
                </div>
              </div>
              <nav aria-label={a.title}>
                <ul>
                  {SECTIONS.map((id) => {
                    const Icon = ICONS[id];
                    const active = id === current;
                    // Phones open on the bare list: the default section is only marked beside its detail
                    const shown = active && !section ? "lg:bg-yellow-soft lg:text-foreground hover:bg-panel" : "bg-yellow-soft text-foreground";
                    return (
                      <li key={id}>
                        <Link
                          href={`/manage/account?section=${id}`}
                          scroll={false}
                          onClick={(e) => open(e, id)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex min-h-12 items-center gap-3 border-b border-border px-4 py-2.5 text-sm transition-colors last:border-b-0",
                            active ? shown : "hover:bg-panel",
                          )}
                        >
                          <Icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-muted-foreground")} />
                          <span className={cn("min-w-0 flex-1 truncate", active && "font-semibold")}>{meta[id].title}</span>
                          {id === "sessions" && !sessionsFailed && (
                            <span className="text-xs text-muted-foreground tabular">{sessions.length}</span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </ListPanel>
          }
          detail={
            <DetailCard
              title={meta[current].title}
              subtitle={meta[current].hint}
              footer={
                current === "password" ? (
                  <Button type="submit" form="account-password" disabled={pending || !pw.next || !userId}>
                    {a.change}
                  </Button>
                ) : undefined
              }
            >
              {body[current]}
            </DetailCard>
          }
        />
      </div>
    </PageBody>
  );
}
