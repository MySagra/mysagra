"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon, KeyRoundIcon, MonitorIcon, PrinterIcon, SmartphoneIcon, UserRoundIcon } from "lucide-react";
import { toast } from "sonner";
import { createApiKey, createUser, deleteUser, patchUser, revokeApiKey } from "@/actions/access";
import { Avatar } from "@/components/common/avatar";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, DetailPlaceholder, FormSection } from "@/components/common/detail-card";
import { Field } from "@/components/common/field";
import { ListDetail, ListEmpty, ListPanel, ListRow } from "@/components/common/list-detail";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { SegmentedTabs } from "@/components/common/segmented-tabs";
import { AddButton } from "@/components/manage/kitchen/kitchen-manager";
import { useSagra } from "@/components/shell/sagra-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { ApiKey, CreatedApiKey, Role, User } from "@/lib/types";
import { cn } from "@/lib/utils";

export function AccessManager({
  tab,
  selected,
  meId,
  users,
  roles,
  keys,
}: {
  tab: "users" | "keys";
  selected: string | null;
  meId: string;
  users: User[];
  roles: Role[];
  keys: ApiKey[];
}) {
  const { t } = useI18n();
  const a = t.access;
  return (
    <PageBody>
      <PageHeader
        title={a.title}
        description={a.subtitle}
        actions={
          <SegmentedTabs
            label={a.title}
            active={tab}
            items={[
              { id: "users", label: a.tabUsers, href: "/manage/access", count: users.length },
              { id: "keys", label: a.tabKeys, href: "/manage/access?tab=keys", count: keys.filter((k) => !k.revokedAt).length },
            ]}
          />
        }
      />
      <div className="mt-6">{tab === "users" ? <UsersView users={users} roles={roles} meId={meId} selected={selected} /> : <KeysView keys={keys} />}</div>
    </PageBody>
  );
}

// Users -------------------------------------------------------------------------

const ROLE_ORDER = ["admin", "maintainer", "operator"] as const;

function UsersView({ users, roles, meId, selected }: { users: User[]; roles: Role[]; meId: string; selected: string | null }) {
  const { t } = useI18n();
  const u = t.access.user;
  const base = "/manage/access";
  const current = users.find((x) => x.id === selected) ?? null;
  return (
    <ListDetail
      hasSelection={!!selected}
      backHref={base}
      list={
        <ListPanel title={u.list} count={users.length} addHref={`${base}?id=new`} addLabel={u.new}>
          {users.length === 0 ? (
            <ListEmpty>{u.none}</ListEmpty>
          ) : (
            users.map((usr) => (
              <ListRow key={usr.id} href={`${base}?id=${usr.id}`} active={usr.id === selected}>
                <Avatar name={usr.username} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{usr.username}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{roleLabel(t, usr.role.name)}</span>
                </span>
                {usr.id === meId && <Badge variant="outline">{u.you}</Badge>}
              </ListRow>
            ))
          )}
        </ListPanel>
      }
      detail={
        selected === "new" ? (
          <UserEditor key="new" user={null} roles={roles} isMe={false} />
        ) : current ? (
          <UserEditor key={current.id} user={current} roles={roles} isMe={current.id === meId} />
        ) : (
          <DetailPlaceholder icon={<UserRoundIcon className="size-5" />} title={u.pick} body={u.pickBody} action={<AddButton href={`${base}?id=new`} label={u.new} />} />
        )
      }
    />
  );
}

function roleLabel(t: ReturnType<typeof useI18n>["t"], name: string) {
  return (t.roles as Record<string, string>)[name] ?? name;
}

function UserEditor({ user, roles, isMe }: { user: User | null; roles: Role[]; isMe: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const u = t.access.user;
  const sortedRoles = [...roles].sort((a, b) => ROLE_ORDER.indexOf(a.name as never) - ROLE_ORDER.indexOf(b.name as never));
  const defaultRole = roles.find((r) => r.name === "operator")?.id ?? roles[0]?.id ?? "";
  const initial = { username: user?.username ?? "", password: "", roleId: user?.roleId ?? defaultRole };
  const [form, setForm] = useState(initial);
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ username?: string; password?: string }>({});
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const save = () => {
    const e: typeof errors = {};
    const username = form.username.trim();
    if (username.length < 4) e.username = u.usernameShort;
    if ((!user || form.password) && form.password.length < 8) e.password = u.passwordShort;
    setErrors(e);
    if (Object.keys(e).length) return;
    if (!user) {
      run(() => createUser({ username, password: form.password, roleId: form.roleId }), u.created, (c) =>
        router.replace(`/manage/access?id=${c.id}`, { scroll: false })
      );
      return;
    }
    const patch: { username?: string; password?: string; role?: string } = {};
    if (username !== user.username) patch.username = username;
    if (form.password) patch.password = form.password;
    if (form.roleId !== user.roleId && !isMe) patch.role = form.roleId;
    run(() => patchUser(user.id, patch), u.saved, () => setForm((f) => ({ ...f, password: "" })));
  };

  return (
    <DetailCard
      title={user ? user.username : u.createTitle}
      subtitle={user ? roleLabel(t, user.role.name) : undefined}
      badge={isMe ? <Badge variant="outline">{u.you}</Badge> : undefined}
      footer={
        <>
          <Button onClick={save} disabled={pending || (!dirty && !!user)}>
            {pending ? t.common.saving : user ? t.common.save : t.common.create}
          </Button>
          {user && !isMe && (
            <div className="ml-auto">
              <ConfirmDelete name={user.username} onConfirm={() => run(() => deleteUser(user.id), u.deleted, () => router.replace("/manage/access", { scroll: false }))} />
            </div>
          )}
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={u.username} htmlFor="us-name" hint={u.usernameHint} error={errors.username}>
          <Input
            id="us-name"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={form.username}
            maxLength={100}
            onChange={(e) => set("username", e.target.value.replace(/\s/g, ""))}
            autoFocus={!user}
          />
        </Field>
        <Field label={user ? u.newPassword : u.password} htmlFor="us-pass" hint={user ? u.passwordKeep : u.passwordHint} error={errors.password}>
          <div className="relative">
            <Input id="us-pass" type={show ? "text" : "password"} autoComplete="new-password" value={form.password} maxLength={72} className="pr-11" onChange={(e) => set("password", e.target.value)} />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? t.login.hidePassword : t.login.showPassword}
              className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground"
            >
              {show ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
            </button>
          </div>
        </Field>
      </div>
      <FormSection title={u.role} description={isMe ? u.ownRole : undefined}>
        <div role="radiogroup" aria-label={u.role} className="grid gap-2">
          {sortedRoles.map((r) => {
            const on = form.roleId === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={isMe}
                onClick={() => set("roleId", r.id)}
                className={cn(
                  "flex items-center gap-3 rounded-md border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  on ? "border-foreground bg-yellow-soft" : "border-border hover:border-foreground/40"
                )}
              >
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", on ? "border-foreground bg-foreground text-background" : "border-input")}>
                  {on && <CheckIcon className="size-3" strokeWidth={3} />}
                </span>
                <span>
                  <span className="block font-heading text-sm font-bold">{roleLabel(t, r.name)}</span>
                  <span className="block text-sm text-muted-foreground">{(u.roleHints as Record<string, string>)[r.name]}</span>
                </span>
              </button>
            );
          })}
        </div>
      </FormSection>
      {user && <p className="text-xs text-muted-foreground">{u.signedOut}</p>}
    </DetailCard>
  );
}

// API keys ----------------------------------------------------------------------

const KEY_TYPES = ["PRINTER", "WEBAPP", "DISPLAY"] as const;
const KEY_ICON = { PRINTER: PrinterIcon, WEBAPP: SmartphoneIcon, DISPLAY: MonitorIcon } as const;

function KeysView({ keys }: { keys: ApiKey[] }) {
  const { t, locale } = useI18n();
  const { settings } = useSagra();
  const k = t.access.key;
  const { pending, run } = useAction();
  const [name, setName] = useState("");
  const [type, setType] = useState<(typeof KEY_TYPES)[number]>("PRINTER");
  const [created, setCreated] = useState<CreatedApiKey | null>(null);
  const [showRevoked, setShowRevoked] = useState(false);
  const active = keys.filter((x) => !x.revokedAt);
  const revoked = keys.filter((x) => x.revokedAt);
  const df = new Intl.DateTimeFormat(locale === "it" ? "it-IT" : "en-GB", { timeZone: settings.general.timezone, day: "numeric", month: "short", year: "numeric" });
  const rel = (iso: string) => relativeTime(iso, locale);

  const create = () => {
    if (!name.trim()) return;
    run(() => createApiKey({ name: name.trim(), type }), undefined, (c) => {
      setCreated(c);
      setName("");
    });
  };

  return (
    <div className="grid max-w-4xl gap-5">
      <section className="rounded-lg border border-border bg-card">
        <header className="border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-lg">{k.new}</h2>
        </header>
        <form
          className="grid gap-4 px-5 py-5 sm:px-6"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <div role="radiogroup" aria-label={k.type} className="grid grid-cols-3 gap-2">
            {KEY_TYPES.map((ty) => {
              const on = type === ty;
              const Icon = KEY_ICON[ty];
              return (
                <button
                  key={ty}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setType(ty)}
                  className={cn(
                    "flex flex-col gap-1 rounded-md border p-3 text-left transition-colors max-sm:items-center max-sm:px-1.5 max-sm:text-center",
                    on ? "border-foreground bg-yellow-soft" : "border-border hover:border-foreground/40"
                  )}
                >
                  <span className="flex items-center gap-2 font-heading text-sm font-bold max-sm:flex-col max-sm:gap-1.5 max-sm:text-xs">
                    <Icon className="size-4" />
                    {k.types[ty]}
                  </span>
                  <span className="text-xs text-muted-foreground max-sm:hidden">{k.typeHints[ty]}</span>
                </button>
              );
            })}
          </div>
          <p className="-mt-1 text-xs text-muted-foreground sm:hidden">{k.typeHints[type]}</p>
          <div className="flex flex-wrap items-end gap-3 max-sm:flex-col max-sm:items-stretch">
            <Field label={k.name} htmlFor="key-name">
              <Input id="key-name" value={name} placeholder={k.namePlaceholder} className="w-72 max-w-full max-sm:w-full" onChange={(e) => setName(e.target.value)} />
            </Field>
            <Button type="submit" disabled={pending || !name.trim()}>
              <KeyRoundIcon />
              {k.create}
            </Button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-card">
        <header className="flex items-baseline gap-2 border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-lg">{k.list}</h2>
          <span className="text-xs text-muted-foreground tabular">{active.length}</span>
        </header>
        {active.length === 0 ? (
          <p className="px-6 py-8 text-sm text-muted-foreground">{k.none}</p>
        ) : (
          <ul>
            {active.map((key) => (
              <KeyRow key={key.id} apiKey={key} meta={`${key.lastUsedAt ? fill(k.lastUsed, { when: rel(key.lastUsedAt) }) : k.neverUsed} · ${fill(k.createdAt, { date: df.format(new Date(key.createdAt)) })}`} />
            ))}
          </ul>
        )}
        {revoked.length > 0 && (
          <div className="border-t border-border">
            <Button variant="ghost" size="sm" className="m-2" onClick={() => setShowRevoked((v) => !v)}>
              {fill(k.showRevoked, { n: revoked.length })}
            </Button>
            {showRevoked && (
              <ul>
                {revoked.map((key) => (
                  <KeyRow key={key.id} apiKey={key} meta={fill(k.createdAt, { date: df.format(new Date(key.createdAt)) })} />
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <CreatedKeyDialog created={created} onClose={() => setCreated(null)} />
    </div>
  );
}

function relativeTime(iso: string, locale: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (mins < 60) return rtf.format(-mins, "minute");
  if (mins < 60 * 24) return rtf.format(-Math.round(mins / 60), "hour");
  return rtf.format(-Math.round(mins / 1440), "day");
}

function KeyRow({ apiKey, meta }: { apiKey: ApiKey; meta: string }) {
  const { t } = useI18n();
  const k = t.access.key;
  const { run } = useAction();
  const Icon = KEY_ICON[apiKey.type];
  return (
    <li className={cn("flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0 sm:px-6", apiKey.revokedAt && "opacity-60")}>
      <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-panel">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{apiKey.name}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <code className="rounded-[4px] bg-panel px-1.5 py-0.5 whitespace-nowrap">
            {apiKey.prefix}…{apiKey.lastDigits}
          </code>
          <span>
            {k.types[apiKey.type]} · {meta}
          </span>
        </span>
      </span>
      {apiKey.revokedAt ? (
        <Badge variant="muted">{k.revokedBadge}</Badge>
      ) : (
        <>
          <span className="sm:hidden">
            <ConfirmDelete iconOnly name={apiKey.name} label={k.revoke} body={k.revokeBody} onConfirm={() => run(() => revokeApiKey(apiKey.id), k.revoked)} />
          </span>
          <span className="max-sm:hidden">
            <ConfirmDelete name={apiKey.name} label={k.revoke} body={k.revokeBody} onConfirm={() => run(() => revokeApiKey(apiKey.id), k.revoked)} />
          </span>
        </>
      )}
    </li>
  );
}

function CreatedKeyDialog({ created, onClose }: { created: CreatedApiKey | null; onClose: () => void }) {
  const { t } = useI18n();
  const k = t.access.key;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!created) return;
    await navigator.clipboard.writeText(created.apiKey);
    setCopied(true);
    toast.success(k.copied);
  };
  return (
    <Dialog
      open={!!created}
      onOpenChange={(o) => {
        if (!o) {
          setCopied(false);
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{k.createdTitle}</DialogTitle>
          <DialogDescription>{k.createdBody}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 rounded-md border border-border bg-panel p-2 pl-3">
          <code className="min-w-0 flex-1 text-sm break-all select-all">{created?.apiKey}</code>
          <Button variant={copied ? "secondary" : "ink"} size="sm" onClick={copy}>
            {copied ? <CheckIcon /> : <CopyIcon />}
            {k.copy}
          </Button>
        </div>
        <DialogFooter>
          <Button
            onClick={() => {
              setCopied(false);
              onClose();
            }}
            disabled={!copied}
          >
            {k.done}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
