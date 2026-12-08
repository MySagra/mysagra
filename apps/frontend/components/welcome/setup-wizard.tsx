"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
  LoaderIcon,
} from "lucide-react";
import type { SettingsData } from "@mysagra/schemas";
import { login, setLocale } from "@/actions/auth";
import { runSetup } from "@/actions/setup";
import { Field, NativeSelect } from "@/components/common/field";
import {
  CallPicker,
  FieldModeRow,
  OrderingPicker,
  TableFields,
  orderingInvalid,
} from "@/components/manage/settings/setting-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const STEPS = [
  "token",
  "sagra",
  "admin",
  "cashDesk",
  "night",
  "summary",
] as const;
type Step = (typeof STEPS)[number];
const COMMON_CURRENCIES = ["EUR", "CHF", "GBP", "USD"];
// The creating screen stays up long enough to be read, then holds with every task checked
const MIN_CREATING_MS = 2400;
const FINISHED_HOLD_MS = 700;

type Form = {
  token: string;
  name: string;
  username: string;
  password: string;
  confirm: string;
  settings: SettingsData;
};

/**
 * First run: proves the installer has the server's token, names the sagra, creates the admin and
 * sets the few rules a cash desk needs on night one. Everything else is changed later in Settings.
 */
export function SetupWizard({ defaults }: { defaults: SettingsData }) {
  const { t } = useI18n();
  const w = t.welcome;
  const [step, setStep] = useState<Step>("token");
  const [phase, setPhase] = useState<"form" | "creating" | "done">("form");
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [form, setForm] = useState<Form>(() => ({
    token: "",
    name: "",
    username: "",
    password: "",
    confirm: "",
    // The sagra runs where it's installed: start from the browser's time zone. The first step doesn't
    // show it, so the server render (schema default) and this never disagree on screen
    settings:
      typeof window === "undefined"
        ? defaults
        : {
            ...defaults,
            general: {
              ...defaults.general,
              timezone:
                Intl.DateTimeFormat().resolvedOptions().timeZone ||
                defaults.general.timezone,
            },
          },
  }));
  const index = STEPS.indexOf(step);
  const st = form.settings;
  const panels = useRef<HTMLDivElement>(null);

  // Every step is mounted at once, so no autoFocus: the first field of the step that opens gets it
  useEffect(() => {
    panels.current
      ?.querySelector<HTMLElement>(
        `[data-step="${step}"] input:not([disabled])`,
      )
      ?.focus({ preventScroll: true });
  }, [step]);

  const set = (k: Exclude<keyof Form, "settings">, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    setError(null);
  };
  const patch = <G extends keyof SettingsData>(
    group: G,
    value: Partial<SettingsData[G]>,
  ) =>
    setForm((f) => ({
      ...f,
      settings: { ...f.settings, [group]: { ...f.settings[group], ...value } },
    }));

  const check = (s: Step) => {
    const e: Partial<Record<keyof Form, string>> = {};
    if (s === "token" && !form.token.trim()) e.token = t.common.required;
    if (s === "sagra" && !form.name.trim()) e.name = t.common.required;
    if (s === "admin") {
      if (form.username.trim().length < 4)
        e.username = t.access.user.usernameShort;
      if (form.password.length < 8) e.password = t.access.user.passwordShort;
      else if (form.password !== form.confirm) e.confirm = t.account.mismatch;
    }
    if (s === "night" && orderingInvalid(st.ordering)) e.settings = "ordering";
    return e;
  };

  // Back is always free; forward needs every step on the way to be valid, and stops on the first that isn't
  const goTo = (target: Step) => {
    const to = STEPS.indexOf(target);
    for (const s of STEPS.slice(index, Math.max(index, to))) {
      const found = check(s);
      if (Object.keys(found).length) {
        setStep(s);
        setErrors(found);
        return;
      }
    }
    setErrors({});
    setError(null);
    setStep(target);
  };

  const submit = async () => {
    setPhase("creating");
    setFinished(false);
    setError(null);
    const startedAt = Date.now();
    const numbers =
      st.orders.table !== "HIDDEN" && st.orders.tableInputs.includes("NUMBER");
    const r = await runSetup({
      token: form.token.trim(),
      sagra: { name: form.name.trim() },
      user: { username: form.username.trim(), password: form.password },
      // The highest table only makes sense when the table is a number
      settings: {
        ...st,
        orders: {
          ...st.orders,
          maxTables: numbers ? st.orders.maxTables : null,
        },
      },
    });
    if (!r.ok) {
      setPhase("form");
      setError(
        r.error === "invalid_data" && r.message
          ? `${w.errors.invalid_data} ${r.message}`
          : w.errors[r.error],
      );
      if (r.error === "invalid_token") {
        setStep("token");
        setErrors({ token: w.errors.invalid_token });
        setError(null);
      }
      return;
    }
    const wait = MIN_CREATING_MS - (Date.now() - startedAt);
    if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
    setFinished(true);
    await new Promise((ok) => setTimeout(ok, FINISHED_HOLD_MS));
    setPhase("done");
  };

  if (phase === "creating")
    return <Creating name={form.name.trim()} finished={finished} />;
  if (phase === "done")
    return (
      <Done
        name={form.name.trim()}
        username={form.username.trim()}
        password={form.password}
      />
    );

  return (
    <div className="w-full max-w-2xl">
      <header className="mb-8 flex items-center gap-3">
        <Image
          src="/logo.svg"
          alt="MySagra"
          width={44}
          height={41}
          priority
        />
        <div className="mr-auto">
          <p className="font-heading text-lg leading-tight font-bold tracking-tight">
            {w.title}
          </p>
          <p className="text-sm text-muted-foreground">{w.subtitle}</p>
        </div>
        <LanguageSwitch />
      </header>

      <Progress step={step} onPick={goTo} />

      <form
        noValidate
        className="rounded-lg border border-border bg-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (step === "summary") void submit();
          else goTo(STEPS[index + 1]);
        }}
      >
        {/*
          Every step is drawn in the same grid cell, only the current one visible: the card is always as
          tall as the tallest step, so moving between steps never moves the header, the bar or the buttons.
          Phones keep only the current step: there a tall empty card would push the buttons off screen.
        */}
        <div ref={panels} className="grid p-5 sm:p-7">
          {STEPS.map((s, i) => (
            <section
              key={s}
              data-step={s}
              inert={s !== step}
              className={cn(
                "[grid-area:1/1]",
                s !== step && "invisible max-sm:hidden",
              )}
            >
              <p className="text-xs font-semibold text-muted-foreground tabular">
                {fill(w.stepOf, { n: i + 1, total: STEPS.length })}
              </p>
              <h1 className="mt-1 text-2xl">{TITLES(w)[s]}</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {BODIES(w)[s]}
              </p>
              <div className="mt-6 grid gap-5">
                {s === "token" && (
                  <>
                    <Field
                      label={w.token}
                      htmlFor="wz-token"
                      error={errors.token}
                    >
                      <Input
                        id="wz-token"
                        value={form.token}
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono"
                        aria-invalid={!!errors.token}
                        onChange={(e) => set("token", e.target.value)}
                      />
                    </Field>
                    <div className="flex gap-3 rounded-md bg-panel px-4 py-3 text-sm">
                      <InfoIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <div>
                        <p className="font-semibold">{w.tokenWhere}</p>
                        <p className="mt-0.5 text-muted-foreground">
                          {w.tokenWhereBody}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {s === "sagra" && (
                  <SagraStep
                    name={form.name}
                    error={errors.name}
                    onName={(v) => set("name", v)}
                    general={st.general}
                    onGeneral={(v) => patch("general", v)}
                  />
                )}

                {s === "admin" && (
                  <AdminStep form={form} errors={errors} set={set} />
                )}

                {s === "cashDesk" && (
                  <>
                    <FieldModeRow
                      label={t.settings.customer}
                      value={st.orders.customer}
                      onChange={(v) => patch("orders", { customer: v })}
                    />
                    <FieldModeRow
                      label={t.settings.table}
                      value={st.orders.table}
                      onChange={(v) => patch("orders", { table: v })}
                    />
                    <TableFields
                      inputs={st.orders.tableInputs}
                      maxTables={st.orders.maxTables}
                      disabled={st.orders.table === "HIDDEN"}
                      onChange={(v) => patch("orders", v)}
                    />
                    <CashDeskPreview
                      orders={st.orders}
                      currency={st.general.currency}
                    />
                  </>
                )}

                {s === "night" && (
                  <>
                    <CallPicker
                      numbers={st.tickets.showNumbers}
                      onChange={(v) => patch("tickets", { showNumbers: v })}
                      label={w.call}
                      code={{ label: w.callCode, hint: w.callCodeHint }}
                      number={{ label: w.callNumber, hint: w.callNumberHint }}
                    />
                    <div className="grid gap-2">
                      <div>
                        <p className="text-sm font-semibold">{w.hours}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.customerApp.hours.hint}
                        </p>
                      </div>
                      <OrderingPicker
                        value={st.ordering}
                        onChange={(v) => patch("ordering", v)}
                        columns
                      />
                    </div>
                  </>
                )}

                {s === "summary" && (
                  <Summary form={form} onEdit={(s) => goTo(s)} />
                )}
              </div>
            </section>
          ))}
          {error && (
            <p
              role="alert"
              className={
                "mt-5 rounded-md bg-danger-soft px-3 py-2.5 text-sm text-danger"
              }
            >
              {error}
              {error === w.errors.already_setup && (
                <Link href="/login" className="ml-1 font-semibold underline">
                  {w.login}
                </Link>
              )}
            </p>
          )}
        </div>

        <footer className="flex items-center gap-2 border-t border-border px-5 py-4 sm:px-7">
          {/* Always there, off on the first step: the buttons never move */}
          <Button
            type="button"
            variant="ghost"
            disabled={index === 0}
            onClick={() => goTo(STEPS[index - 1])}
          >
            <ArrowLeftIcon />
            {w.back}
          </Button>
          <Button
            type="submit"
            className="ml-auto"
            variant={step === "summary" ? "ink" : "default"}
          >
            {step === "summary" ? w.finish : w.next}
            {step === "summary" ? <CheckIcon /> : <ArrowRightIcon />}
          </Button>
        </footer>
      </form>
    </div>
  );
}

type W = ReturnType<typeof useI18n>["t"]["welcome"];
const TITLES = (w: W): Record<Step, string> => ({
  token: w.tokenTitle,
  sagra: w.sagraTitle,
  admin: w.adminTitle,
  cashDesk: w.cashDeskTitle,
  night: w.nightTitle,
  summary: w.summaryTitle,
});
const BODIES = (w: W): Record<Step, string> => ({
  token: w.tokenBody,
  sagra: w.sagraBody,
  admin: w.adminBody,
  cashDesk: w.cashDeskBody,
  night: w.nightBody,
  summary: w.summaryBody,
});

/** The steps as a bar, each one a way there: going ahead stops on the first step that still misses something. */
function Progress({ step, onPick }: { step: Step; onPick: (s: Step) => void }) {
  const { t } = useI18n();
  const w = t.welcome;
  const index = STEPS.indexOf(step);
  return (
    <ol
      className="mb-4 grid grid-cols-6 gap-1.5 sm:gap-2"
      aria-label={fill(w.stepOf, { n: index + 1, total: STEPS.length })}
    >
      {STEPS.map((s, i) => (
        <li key={s}>
          <button
            type="button"
            aria-current={i === index ? "step" : undefined}
            onClick={() => onPick(s)}
            className="group grid w-full cursor-pointer gap-1.5 rounded-sm py-1 text-left aria-[current=step]:cursor-default"
          >
            <span
              className={cn(
                "h-1.5 rounded-full transition-colors duration-200",
                i < index
                  ? "bg-foreground group-hover:bg-foreground/70"
                  : i === index
                    ? "bg-yellow"
                    : "bg-panel-strong group-hover:bg-muted-foreground/40",
              )}
            />
            {/* Phones: bars only, six names would not fit; the card says which step it is */}
            <span
              className={cn(
                "flex items-center gap-1 text-xs font-semibold max-sm:hidden",
                i === index ? "text-foreground" : "text-muted-foreground",
                i !== index && "group-hover:text-foreground",
              )}
            >
              {i < index && (
                <CheckIcon className="size-3 shrink-0" strokeWidth={3} />
              )}
              <span className="truncate">{w.steps[s]}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function SagraStep({
  name,
  error,
  onName,
  general,
  onGeneral,
}: {
  name: string;
  error?: string;
  onName: (v: string) => void;
  general: SettingsData["general"];
  onGeneral: (v: Partial<SettingsData["general"]>) => void;
}) {
  const { t } = useI18n();
  const w = t.welcome;
  const timezones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [general.timezone];
    }
  }, [general.timezone]);
  const currencies = useMemo(() => {
    try {
      const all = Intl.supportedValuesOf("currency");
      return [
        ...COMMON_CURRENCIES,
        ...all.filter((c) => !COMMON_CURRENCIES.includes(c)),
      ];
    } catch {
      return COMMON_CURRENCIES;
    }
  }, []);

  return (
    <>
      <Field label={t.settings.name} htmlFor="wz-name" error={error}>
        <Input
          id="wz-name"
          value={name}
          maxLength={100}
          placeholder={w.sagraPlaceholder}
          aria-invalid={!!error}
          onChange={(e) => onName(e.target.value)}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <Field
          label={t.settings.timezone}
          htmlFor="wz-tz"
          hint={w.timezoneDetected}
        >
          <NativeSelect
            id="wz-tz"
            value={general.timezone}
            onChange={(e) => onGeneral({ timezone: e.target.value })}
          >
            {timezones.map((tz) => (
              <option key={tz} value={tz}>
                {tz.replace(/_/g, " ")}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t.settings.currency} htmlFor="wz-cur">
          <NativeSelect
            id="wz-cur"
            value={general.currency}
            onChange={(e) => onGeneral({ currency: e.target.value })}
          >
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
    </>
  );
}

function AdminStep({
  form,
  errors,
  set,
}: {
  form: Form;
  errors: Partial<Record<keyof Form, string>>;
  set: (k: "username" | "password" | "confirm", v: string) => void;
}) {
  const { t } = useI18n();
  const w = t.welcome;
  const [show, setShow] = useState(false);
  return (
    <>
      <Field
        label={t.access.user.username}
        htmlFor="wz-user"
        error={errors.username}
      >
        <Input
          id="wz-user"
          autoComplete="username"
          autoCapitalize="none"
          value={form.username}
          maxLength={100}
          aria-invalid={!!errors.username}
          onChange={(e) => set("username", e.target.value.replace(/\s/g, ""))}
        />
      </Field>
      <Field
        label={t.access.user.password}
        htmlFor="wz-pass"
        hint={t.access.user.passwordHint}
        error={errors.password}
      >
        <div className="relative">
          <Input
            id="wz-pass"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            maxLength={72}
            className="pr-11"
            value={form.password}
            aria-invalid={!!errors.password}
            onChange={(e) => set("password", e.target.value)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground"
            aria-label={show ? w.hide : w.show}
            aria-pressed={show}
            onClick={() => setShow((v) => !v)}
          >
            {show ? <EyeOffIcon /> : <EyeIcon />}
          </Button>
        </div>
      </Field>
      <Field label={w.confirm} htmlFor="wz-confirm" error={errors.confirm}>
        <Input
          id="wz-confirm"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          maxLength={72}
          value={form.confirm}
          aria-invalid={!!errors.confirm}
          onChange={(e) => set("confirm", e.target.value)}
        />
      </Field>
    </>
  );
}

/** What the cashier will see: the asked fields above the dishes, the required ones marked. */
function CashDeskPreview({
  orders,
  currency,
}: {
  orders: SettingsData["orders"];
  currency: string;
}) {
  const { t, locale } = useI18n();
  const w = t.welcome;
  const money = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" });
  const tableHint =
    orders.tableInputs.length === 2
      ? w.previewTableBoth
      : orders.tableInputs[0] === "NUMBER"
        ? w.previewTableNumber
        : w.previewTableText;
  const fields = [
    orders.customer !== "HIDDEN" && {
      label: t.settings.customer,
      required: orders.customer === "REQUIRED",
      hint: "Mario",
    },
    orders.table !== "HIDDEN" && {
      label: t.settings.table,
      required: orders.table === "REQUIRED",
      hint: tableHint,
    },
  ].filter(Boolean) as { label: string; required: boolean; hint: string }[];

  return (
    <figure className="grid gap-2">
      <figcaption className="text-xs font-semibold text-muted-foreground">
        {w.preview}
      </figcaption>
      <div
        aria-hidden
        className="rounded-md border border-border bg-background p-4"
      >
        <p className="font-heading text-sm font-bold">{w.previewOrder}</p>
        {/* Fixed room for two fields: switching modes changes the content, not the height */}
        <div className="mt-3 grid min-h-[4.25rem] content-start gap-2 sm:grid-cols-2">
          {fields.length === 0 ? (
            <p className="self-center text-xs text-muted-foreground sm:col-span-2">
              {w.previewNoFields}
            </p>
          ) : (
            fields.map((f) => (
              <div key={f.label} className="grid gap-1">
                <span className="flex items-baseline gap-1.5 text-xs font-semibold">
                  {f.label}
                  {f.required && (
                    <span className="text-2xs font-normal text-danger">
                      {w.previewRequired}
                    </span>
                  )}
                </span>
                <span className="flex h-9 items-center rounded-sm border border-input bg-card px-3 text-xs text-muted-foreground">
                  {f.hint}
                </span>
              </div>
            ))
          )}
        </div>
        <div className="mt-3 flex items-center gap-3 border-t border-border pt-3 text-xs">
          <span className="grid size-6 place-items-center rounded-full bg-panel font-bold tabular">
            2
          </span>
          <span className="mr-auto">{w.previewDish}</span>
          <span className="font-semibold tabular">{money.format(17)}</span>
          <span className="rounded-full bg-yellow px-3 py-1.5 font-semibold text-ink">
            {w.previewSend}
          </span>
        </div>
      </div>
    </figure>
  );
}

/** Code (K7Q) or progressive number (42): how an order is called on screens and receipts. */
function Summary({ form, onEdit }: { form: Form; onEdit: (s: Step) => void }) {
  const { t } = useI18n();
  const w = t.welcome;
  const { orders, ordering, tickets, general } = form.settings;
  const modes = t.settings.fieldModes;
  const table = () => {
    if (orders.table === "HIDDEN") return modes.HIDDEN;
    const inputs = orders.tableInputs
      .map((i) => t.settings.tableInputTypes[i].toLowerCase())
      .join(", ");
    const max =
      orders.tableInputs.includes("NUMBER") && orders.maxTables
        ? ` (${fill(w.tableUpTo, { n: orders.maxTables })})`
        : "";
    return `${modes[orders.table]} · ${inputs}${max}`;
  };
  const hours =
    ordering.mode === "SCHEDULE"
      ? `${t.customerApp.hours.modes.SCHEDULE} · ${ordering.opensAt}–${ordering.closesAt}`
      : t.customerApp.hours.modes[ordering.mode];

  const rows: { label: string; value: string; step: Step; mono?: boolean }[] = [
    {
      label: w.rows.token,
      value: `••••${form.token.trim().slice(-4)}`,
      step: "token",
      mono: true,
    },
    { label: w.rows.sagra, value: form.name.trim(), step: "sagra" },
    {
      label: w.rows.regional,
      value: `${general.timezone.replace(/_/g, " ")} · ${general.currency}`,
      step: "sagra",
    },
    { label: w.rows.admin, value: form.username.trim(), step: "admin" },
    { label: w.rows.customer, value: modes[orders.customer], step: "cashDesk" },
    { label: w.rows.table, value: table(), step: "cashDesk" },
    {
      label: w.rows.call,
      value: tickets.showNumbers
        ? `${w.callNumber} (42)`
        : `${w.callCode} (K7Q)`,
      step: "night",
    },
    { label: w.rows.hours, value: hours, step: "night" },
  ];

  return (
    <dl className="divide-y divide-border rounded-md border border-border">
      {rows.map((r) => (
        <div
          key={r.label}
          className="flex items-center gap-3 py-1.5 pr-1.5 pl-4 sm:grid sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
        >
          <div className="min-w-0 flex-1 sm:contents">
            <dt className="text-xs text-muted-foreground sm:text-sm">
              {r.label}
            </dt>
            <dd
              className={cn(
                "truncate text-sm font-semibold",
                r.mono && "font-mono",
              )}
            >
              {r.value}
            </dd>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() => onEdit(r.step)}
          >
            {w.edit}
          </Button>
        </div>
      ))}
    </dl>
  );
}

/** The setup is one request: the tasks only pace the wait, the last spins until the answer arrives. */
function Creating({ name, finished }: { name: string; finished: boolean }) {
  const { t } = useI18n();
  const w = t.welcome;
  const tasks = [
    w.creatingTasks.sagra,
    w.creatingTasks.settings,
    w.creatingTasks.account,
  ];
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done >= tasks.length - 1) return;
    const timer = setTimeout(() => setDone((d) => d + 1), 800);
    return () => clearTimeout(timer);
  }, [done, tasks.length]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full max-w-md text-center"
    >
      {/* The MySagra tent inside a turning ring: the same logo lands on the welcome screen next */}
      <span className="relative mx-auto mb-6 grid size-24 place-items-center">
        <span className="absolute inset-0 rounded-full border-4 border-panel-strong" />
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-yellow [animation-duration:1.1s] motion-reduce:animate-none" />
        <Image
          src="/logo.svg"
          alt=""
          width={46}
          height={43}
          className="motion-safe:animate-pulse"
          priority
        />
      </span>
      <h1 className="text-2xl">{w.creatingTitle}</h1>
      <p className="mt-1.5 text-muted-foreground">{name}</p>
      <ul className="mt-7 grid gap-2 text-left">
        {tasks.map((task, i) => {
          const ok = finished || i < done;
          return (
            <li
              key={task}
              className="flex items-center gap-3 rounded-md border border-border bg-card px-4 py-3 text-sm motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1"
              style={{
                animationDelay: `${i * 100}ms`,
                animationFillMode: "both",
              }}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-300",
                  ok
                    ? "bg-foreground text-background"
                    : "bg-panel text-muted-foreground",
                )}
              >
                {ok ? (
                  <CheckIcon className="size-3.5" strokeWidth={3} />
                ) : (
                  <LoaderIcon className="size-3.5 animate-spin motion-reduce:animate-none" />
                )}
              </span>
              <span
                className={ok ? "text-foreground" : "text-muted-foreground"}
              >
                {task}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Sagra created. "Go in" signs in with the new account: done here, not in the setup action, which would refresh /welcome away. */
function Done({
  name,
  username,
  password,
}: {
  name: string;
  username: string;
  password: string;
}) {
  const { t } = useI18n();
  const w = t.welcome;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  const go = () =>
    start(async () => {
      const r = await login(username, password);
      if (r.ok) router.replace("/");
      else setFailed(true);
    });

  // Staggered entrance: logo, welcome, name, button
  const enter = (ms: number) => ({
    className:
      "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500",
    style: { animationDelay: `${ms}ms`, animationFillMode: "both" as const },
  });

  return (
    <div className="flex w-full max-w-md flex-col items-center text-center">
      {/* The tent lands with two yellow rings spreading out from it */}
      <div
        aria-hidden
        className="relative mb-8 grid size-32 place-items-center"
      >
        <span className="absolute inset-3 rounded-full bg-yellow/40 motion-safe:animate-[welcome-ring_1.4s_ease-out_both]" />
        <span
          className="absolute inset-3 rounded-full bg-yellow/25 motion-safe:animate-[welcome-ring_1.4s_ease-out_both]"
          style={{ animationDelay: "250ms" }}
        />
        <span className="relative grid size-28 place-items-center rounded-full border border-border bg-card shadow-lifted motion-safe:animate-[welcome-logo_700ms_cubic-bezier(0.34,1.56,0.64,1)_both]">
          <Image src="/logo.svg" alt="" width={68} height={63} priority />
        </span>
      </div>
      <p
        {...enter(300)}
        className={cn(enter(300).className, "text-sm font-semibold text-ochre")}
      >
        {w.title}
      </p>
      <h1 {...enter(420)} className={cn(enter(420).className, "mt-2 text-3xl")}>
        {fill(w.doneTitle, { name })}
      </h1>
      <p
        {...enter(540)}
        className={cn(enter(540).className, "mt-2 text-muted-foreground")}
      >
        {failed ? w.loginFailed : w.doneBody}
      </p>
      <div {...enter(700)} className={cn(enter(700).className, "mt-7")}>
        {failed ? (
          <Button asChild size="lg">
            <Link href="/login">
              {w.login}
              <ArrowRightIcon />
            </Link>
          </Button>
        ) : (
          <Button size="lg" onClick={go} disabled={pending} autoFocus>
            {w.start}
            {pending ? (
              <LoaderIcon className="animate-spin" />
            ) : (
              <ArrowRightIcon />
            )}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Italian or English, before anything else is filled. */
function LanguageSwitch() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <div
      role="radiogroup"
      aria-label={t.welcome.language}
      className="flex rounded-sm bg-panel p-0.5"
    >
      {(["it", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={locale === l}
          onClick={() =>
            start(async () => {
              await setLocale(l);
              router.refresh();
            })
          }
          className={cn(
            "h-8 rounded-[6px] px-2.5 text-xs font-semibold uppercase transition-colors pointer-coarse:h-10",
            locale === l
              ? "bg-card text-foreground ring-1 ring-border dark:bg-panel-strong"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
