"use client";

import { ImageCropDialog } from "@/components/common/image-crop-dialog";
import { useMemo, useRef, useState } from "react";
import { ImageIcon } from "lucide-react";
import {
  deleteReceiptLogo,
  updateSettings,
  uploadReceiptLogo,
} from "@/actions/settings";
import { Field, NativeSelect, SwitchRow } from "@/components/common/field";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { imageSrc } from "@/components/manage/menu/category-editor";
import { CallPicker, FieldModeRow, TableFields } from "@/components/manage/settings/setting-controls";
import { useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { SagraSettings } from "@/lib/types";

const COMMON_CURRENCIES = ["EUR", "CHF", "GBP", "USD"];

export function SettingsForm({ data }: { data: SagraSettings }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const { pending, run } = useAction();
  const s = t.settings;
  const initial = useMemo(
    () => ({ name: data.sagra.name, settings: data.settings }),
    [data],
  );
  const [form, setForm] = useState(initial);
  const [nameError, setNameError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const st = form.settings;
  const readOnly = !can.admin;

  const patch = <G extends keyof typeof st>(
    group: G,
    value: Partial<(typeof st)[G]>,
  ) =>
    setForm((f) => ({
      ...f,
      settings: { ...f.settings, [group]: { ...f.settings[group], ...value } },
    }));

  const timezones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [st.general.timezone];
    }
  }, [st.general.timezone]);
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

  const save = () => {
    if (!form.name.trim()) return setNameError(t.common.required);
    run(
      () =>
        updateSettings({
          sagra: { name: form.name.trim() },
          settings: form.settings,
        }),
      s.saved,
    );
  };

  return (
    <PageBody>
      <PageHeader title={s.title} description={s.subtitle} />
      {readOnly && (
        <p className="mt-4 rounded-md bg-panel px-4 py-3 text-sm text-muted-foreground">
          {s.adminOnly}
        </p>
      )}

      <fieldset disabled={readOnly} className="mt-6 grid max-w-3xl gap-5">
        <Section title={s.sagra} description={s.sagraHint}>
          <Field label={s.nameLabel} htmlFor="set-name" error={nameError}>
            <Input
              id="set-name"
              value={form.name}
              maxLength={100}
              onChange={(e) => {
                setNameError(null);
                setForm({ ...form, name: e.target.value });
              }}
            />
          </Field>
          <LogoField logo={data.sagra.receiptLogo} disabled={readOnly} />
        </Section>

        {/* Shown by every app and on receipts, not only at the cash desk */}
        <Section title={s.identifier} description={s.identifierHint}>
          <div className="grid gap-2">
            <CallPicker
              numbers={st.tickets.showNumbers}
              onChange={(v) => patch("tickets", { showNumbers: v })}
              label={s.orderId}
              showLabel={false}
              code={{ label: s.orderIdCode, hint: s.orderIdCodeHint }}
              number={{ label: s.orderIdNumber, hint: s.orderIdNumberHint }}
            />
            <p className="text-xs text-muted-foreground">{s.orderIdNote}</p>
          </div>
        </Section>

        <Section title={s.regional}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={s.timezone} htmlFor="set-tz" hint={s.timezoneHint}>
              <NativeSelect
                id="set-tz"
                value={st.general.timezone}
                onChange={(e) => patch("general", { timezone: e.target.value })}
              >
                {timezones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz.replace(/_/g, " ")}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={s.currency} htmlFor="set-cur" hint={s.currencyHint}>
              <NativeSelect
                id="set-cur"
                value={st.general.currency}
                onChange={(e) => patch("general", { currency: e.target.value })}
              >
                {currencies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
        </Section>

        <Section title={s.cashDesk} description={s.cashDeskHint}>
          <FieldModeRow
            label={s.customer}
            value={st.orders.customer}
            onChange={(v) => patch("orders", { customer: v })}
          />
          <FieldModeRow
            label={s.table}
            value={st.orders.table}
            onChange={(v) => patch("orders", { table: v })}
          />
          <TableFields
            inputs={st.orders.tableInputs}
            maxTables={st.orders.maxTables}
            disabled={st.orders.table === "HIDDEN"}
            onChange={(v) => patch("orders", v)}
          />
        </Section>

        <Section title={s.monitor} description={s.monitorHint}>
          <SwitchRow
            label={s.syncCompletion}
            description={s.syncCompletionHint}
            control={
              <Switch
                checked={st.preparation.syncCompletion}
                onCheckedChange={(v) =>
                  patch("preparation", { syncCompletion: v })
                }
              />
            }
          />
        </Section>

        <Section title={s.print} description={s.printHint}>
          <SwitchRow
            label={s.pickupTickets}
            description={s.pickupTicketsHint}
            control={
              <Switch
                checked={st.stations.pickupTickets}
                onCheckedChange={(v) => patch("stations", { pickupTickets: v })}
              />
            }
          />
        </Section>

      </fieldset>

      {can.admin && dirty && (
        <div className="sticky bottom-4 z-20 mt-6 flex max-w-3xl max-lg:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] items-center gap-3 rounded-full border border-border bg-card/95 py-2 pr-2 pl-5 shadow-lifted backdrop-blur-sm">
          <span className="mr-auto text-sm font-semibold">
            {t.common.unsavedChanges}
          </span>
          <Button variant="ghost" onClick={() => setForm(initial)}>
            {t.common.discard}
          </Button>
          <Button onClick={save} disabled={pending}>
            {pending ? t.common.saving : t.common.save}
          </Button>
        </div>
      )}
    </PageBody>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-5 py-4 sm:px-6">
        <h2 className="text-lg">{title}</h2>
        {description && (
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        )}
      </header>
      <div className="grid gap-5 px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

function LogoField({
  logo,
  disabled,
}: {
  logo: string | null;
  disabled: boolean;
}) {
  const { t } = useI18n();
  const s = t.settings;
  const { pending, run } = useAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState<File | null>(null);
  const onFile = (file?: File) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("image", file);
    run(() => uploadReceiptLogo(fd), s.logoUploaded);
  };
  return (
    <div className="grid gap-2">
      <p className="text-sm font-semibold">{s.logo}</p>
      <div className="flex flex-wrap items-center gap-4">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc(logo)}
            alt=""
            className="h-16 w-40 rounded-md border border-border bg-white object-contain p-2"
          />
        ) : (
          <span className="grid h-16 w-40 place-items-center rounded-md border border-dashed border-input text-muted-foreground">
            <ImageIcon className="size-5" />
          </span>
        )}
        {!disabled && (
          <div className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                setCropping(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <ImageCropDialog
              file={cropping}
              ratios={[{ label: "1:1", value: 1 }]}
              thermal
              onCancel={() => setCropping(null)}
              onConfirm={(f) => {
                setCropping(null);
                onFile(f);
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => fileRef.current?.click()}
            >
              {logo ? s.logoReplace : s.logoUpload}
            </Button>
            {logo && (
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => run(() => deleteReceiptLogo(), s.logoRemoved)}
              >
                {s.logoRemove}
              </Button>
            )}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{s.logoHint}</p>
    </div>
  );
}
