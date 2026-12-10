"use client";

import { ImageCropDialog } from "@/components/common/image-crop-dialog";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChefHatIcon, HashIcon, ImageIcon, PrinterIcon, SlidersHorizontalIcon, WalletIcon } from "lucide-react";
import {
  deleteReceiptLogo,
  updateSettings,
  uploadReceiptLogo,
} from "@/actions/settings";
import { DetailCard, FormSection } from "@/components/common/detail-card";
import { Field, NativeSelect, SwitchRow } from "@/components/common/field";
import { ListDetail, ListPanel } from "@/components/common/list-detail";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { imageSrc } from "@/components/manage/menu/category-editor";
import { SETTINGS_SECTIONS, type SettingsSection } from "@/components/manage/settings/sections";
import { CallPicker, FieldModeRow, TableFields } from "@/components/manage/settings/setting-controls";
import { useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { SagraSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

const COMMON_CURRENCIES = ["EUR", "CHF", "GBP", "USD"];

const ICONS: Record<SettingsSection, React.ComponentType<{ className?: string }>> = {
  general: SlidersHorizontalIcon,
  orders: HashIcon,
  cashdesk: WalletIcon,
  mycomanda: ChefHatIcon,
  print: PrinterIcon,
};

/**
 * Same frame as the other Allestimento pages: the sections on the left, the chosen one on the
 * right. One form behind all of them, so changes in several sections are saved together.
 */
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
  // Switching section only rewrites the URL (no server round trip): the form and its unsaved
  // changes stay, and the address still opens the same section
  const params = useSearchParams();
  const section = SETTINGS_SECTIONS.find((id) => id === params.get("section")) ?? null;
  const current = section ?? "general";
  const open = (e: React.MouseEvent<HTMLAnchorElement>, id: SettingsSection) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    window.history.pushState(null, "", `/manage/settings?section=${id}`);
  };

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

  // What each section holds, to mark the ones with unsaved changes
  const parts = (v: typeof form): Record<SettingsSection, unknown> => ({
    general: [v.name, v.settings.general],
    orders: v.settings.tickets.showNumbers,
    cashdesk: v.settings.orders,
    mycomanda: v.settings.preparation,
    print: v.settings.stations,
  });
  const now = parts(form);
  const before = parts(initial);
  const changed = (id: SettingsSection) => JSON.stringify(now[id]) !== JSON.stringify(before[id]);
  const others = SETTINGS_SECTIONS.filter((id) => id !== current && changed(id));

  const meta: Record<SettingsSection, { title: string; hint: string }> = {
    general: { title: s.general, hint: s.generalHint },
    orders: { title: s.identifier, hint: s.identifierHint },
    cashdesk: { title: s.cashDesk, hint: s.cashDeskHint },
    mycomanda: { title: s.monitor, hint: s.monitorHint },
    print: { title: s.print, hint: s.printHint },
  };

  const save = () => {
    if (!form.name.trim()) {
      setNameError(t.common.required);
      return;
    }
    run(
      () =>
        updateSettings({
          sagra: { name: form.name.trim() },
          settings: form.settings,
        }),
      s.saved,
    );
  };

  const body: Record<SettingsSection, React.ReactNode> = {
    general: (
      <>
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
        <FormSection title={s.regional}>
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
        </FormSection>
      </>
    ),
    orders: (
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
    ),
    cashdesk: (
      <>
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
      </>
    ),
    mycomanda: (
      <SwitchRow
        label={s.syncCompletion}
        description={s.syncCompletionHint}
        control={
          <Switch
            checked={st.preparation.syncCompletion}
            onCheckedChange={(v) => patch("preparation", { syncCompletion: v })}
          />
        }
      />
    ),
    print: (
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
    ),
  };

  return (
    <PageBody>
      <PageHeader title={s.title} description={s.subtitle} />
      {readOnly && (
        <p className="mt-4 rounded-md bg-panel px-4 py-3 text-sm text-muted-foreground">
          {s.adminOnly}
        </p>
      )}

      <div className="mt-6">
        <ListDetail
          hasSelection={!!section}
          backHref="/manage/settings"
          listWidth="lg:w-[18rem]"
          list={
            <ListPanel>
              <nav aria-label={s.title}>
                <ul>
                  {SETTINGS_SECTIONS.map((id) => {
                    const Icon = ICONS[id];
                    const active = id === current;
                    // Phones open on the bare list: the default section is only marked beside its detail
                    const shown = active && !section ? "lg:bg-yellow-soft lg:text-foreground hover:bg-panel" : "bg-yellow-soft text-foreground";
                    return (
                      <li key={id}>
                        <Link
                          href={`/manage/settings?section=${id}`}
                          scroll={false}
                          onClick={(e) => open(e, id)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex min-h-12 items-center gap-3 border-b border-border px-4 py-2.5 text-sm transition-colors",
                            active ? shown : "hover:bg-panel",
                          )}
                        >
                          <Icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-muted-foreground")} />
                          <span className={cn("min-w-0 flex-1 truncate", active && "font-semibold")}>{meta[id].title}</span>
                          {changed(id) && (
                            <span className="size-2 shrink-0 rounded-full bg-yellow ring-2 ring-yellow/30" title={t.common.unsavedChanges}>
                              <span className="sr-only">{t.common.unsavedChanges}</span>
                            </span>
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
                can.admin ? (
                  <>
                    <Button onClick={save} disabled={pending || !dirty}>
                      {pending ? t.common.saving : t.common.save}
                    </Button>
                    {dirty && (
                      <Button variant="ghost" onClick={() => setForm(initial)}>
                        {t.common.discard}
                      </Button>
                    )}
                    {others.length > 0 && (
                      <p className="ml-auto text-xs text-muted-foreground">
                        {fill(s.alsoChanged, { sections: others.map((id) => meta[id].title).join(", ") })}
                      </p>
                    )}
                  </>
                ) : undefined
              }
            >
              <fieldset disabled={readOnly} className="grid gap-5">
                {body[current]}
              </fieldset>
            </DetailCard>
          }
        />
      </div>
    </PageBody>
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
