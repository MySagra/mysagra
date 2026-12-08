"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, MonitorIcon, WalletIcon } from "lucide-react";
import { DISPLAY_ZOOM_MAX, DISPLAY_ZOOM_MIN } from "@mysagra/schemas";
import {
  createCashRegister,
  createDisplay,
  deleteCashRegister,
  deleteDisplay,
  setCashRegisterEnabled,
  updateCashRegister,
  updateDisplay,
} from "@/actions/devices";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, DetailPlaceholder, FormSection } from "@/components/common/detail-card";
import { Field, NativeSelect, SwitchRow } from "@/components/common/field";
import { ListDetail, ListEmpty, ListPanel, ListRow } from "@/components/common/list-detail";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { SegmentedTabs } from "@/components/common/segmented-tabs";
import { AddButton } from "@/components/manage/kitchen/kitchen-manager";
import { useSagra } from "@/components/shell/sagra-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { CashRegister, Display, Printer, Station } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RegistersManager({
  tab,
  selected,
  registers,
  displays,
  printers,
  stations,
}: {
  tab: "registers" | "displays";
  selected: string | null;
  registers: CashRegister[];
  displays: Display[];
  printers: Printer[];
  stations: Station[];
}) {
  const { t } = useI18n();
  return (
    <PageBody>
      <PageHeader
        title={t.registers.title}
        description={t.registers.subtitle}
        actions={
          <SegmentedTabs
            label={t.registers.title}
            active={tab}
            items={[
              { id: "registers", label: t.registers.tabRegisters, href: "/manage/registers", count: registers.length },
              { id: "displays", label: t.registers.tabDisplays, href: "/manage/registers?tab=displays", count: displays.length },
            ]}
          />
        }
      />
      <div className="mt-6">
        {tab === "registers" ? (
          <RegistersView registers={registers} printers={printers} selected={selected} />
        ) : (
          <DisplaysView displays={displays} stations={stations} selected={selected} />
        )}
      </div>
    </PageBody>
  );
}

// Cash registers ---------------------------------------------------------------

function RegistersView({ registers, printers, selected }: { registers: CashRegister[]; printers: Printer[]; selected: string | null }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const r = t.registers.register;
  const base = "/manage/registers";
  const current = registers.find((x) => x.id === selected) ?? null;
  const printerName = (id: string | null) => printers.find((p) => p.id === id)?.name;

  return (
    <ListDetail
      hasSelection={!!selected}
      backHref={base}
      list={
        <ListPanel title={r.list} count={registers.length} addHref={can.create ? `${base}?id=new` : undefined} addLabel={r.new}>
          {registers.length === 0 ? (
            <ListEmpty>{r.none}</ListEmpty>
          ) : (
            registers.map((reg) => (
              <ListRow key={reg.id} href={`${base}?id=${reg.id}`} active={reg.id === selected} muted={!reg.enabled}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{reg.name}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {printerName(reg.defaultPrinterId) ?? r.noPrinter}
                  </span>
                </span>
                {!reg.enabled && <Badge variant="muted">{r.off}</Badge>}
              </ListRow>
            ))
          )}
        </ListPanel>
      }
      detail={
        selected === "new" && can.create ? (
          <RegisterEditor key="new" register={null} printers={printers} />
        ) : current ? (
          <RegisterEditor key={current.id} register={current} printers={printers} />
        ) : (
          <DetailPlaceholder
            icon={<WalletIcon className="size-5" />}
            title={r.pick}
            body={registers.length ? r.pickBody : r.none}
            action={can.create ? <AddButton href={`${base}?id=new`} label={r.new} /> : undefined}
          />
        )
      }
    />
  );
}

function RegisterEditor({ register, printers }: { register: CashRegister | null; printers: Printer[] }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const router = useRouter();
  const { pending, run } = useAction();
  const r = t.registers.register;
  const initial = { name: register?.name ?? "", enabled: register?.enabled ?? true, defaultPrinterId: register?.defaultPrinterId ?? "" };
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const save = () => {
    if (!form.name.trim()) return setError(t.common.required);
    const payload = { name: form.name.trim(), enabled: form.enabled, defaultPrinterId: form.defaultPrinterId || null };
    if (register) run(() => updateCashRegister(register.id, payload), r.saved);
    else run(() => createCashRegister(payload), r.created, (c) => router.replace(`/manage/registers?id=${c.id}`, { scroll: false }));
  };

  return (
    <DetailCard
      title={register ? register.name : r.createTitle}
      badge={register && !register.enabled ? <Badge variant="muted">{r.off}</Badge> : undefined}
      footer={
        can.edit ? (
          <>
            <Button onClick={save} disabled={pending || (!dirty && !!register)}>
              {pending ? t.common.saving : register ? t.common.save : t.common.create}
            </Button>
            {register && can.delete && (
              <div className="ml-auto">
                <ConfirmDelete
                  name={register.name}
                  onConfirm={() => run(() => deleteCashRegister(register.id), r.deleted, () => router.replace("/manage/registers", { scroll: false }))}
                />
              </div>
            )}
          </>
        ) : undefined
      }
    >
      {!can.edit && <ReadOnlyNote />}
      <fieldset disabled={!can.edit} className="grid gap-5">
        <Field label={r.name} htmlFor="cr-name" error={error}>
          <Input
            id="cr-name"
            value={form.name}
            placeholder={r.namePlaceholder}
            onChange={(e) => {
              setError(null);
              setForm({ ...form, name: e.target.value });
            }}
            autoFocus={!register}
          />
        </Field>
        <Field label={r.printer} htmlFor="cr-printer" hint={r.printerHint}>
          <NativeSelect id="cr-printer" value={form.defaultPrinterId} onChange={(e) => setForm({ ...form, defaultPrinterId: e.target.value })}>
            <option value="">{r.noPrinter}</option>
            {printers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <SwitchRow
          label={r.enabled}
          description={r.enabledHint}
          control={
            <Switch
              checked={form.enabled}
              onCheckedChange={(enabled) => {
                if (register && !dirty) {
                  // A lone on/off flip saves at once: it is the one change made mid-night
                  setForm({ ...form, enabled });
                  run(() => setCashRegisterEnabled(register.id, enabled), r.saved);
                } else setForm({ ...form, enabled });
              }}
            />
          }
        />
      </fieldset>
    </DetailCard>
  );
}

// Displays ---------------------------------------------------------------------

const VIEWS = ["READY", "PREPARING", "HYBRID"] as const;

function DisplaysView({ displays, stations, selected }: { displays: Display[]; stations: Station[]; selected: string | null }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const d = t.registers.display;
  const base = "/manage/registers?tab=displays";
  const current = displays.find((x) => x.id === selected) ?? null;

  return (
    <ListDetail
      hasSelection={!!selected}
      backHref={base}
      list={
        <ListPanel title={d.list} count={displays.length} addHref={can.create ? `${base}&id=new` : undefined} addLabel={d.new}>
          {displays.length === 0 ? (
            <ListEmpty>{d.none}</ListEmpty>
          ) : (
            displays.map((dp) => (
              <ListRow key={dp.id} href={`${base}&id=${dp.id}`} active={dp.id === selected}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{dp.name}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">{d.views[dp.view]}</span>
                </span>
              </ListRow>
            ))
          )}
        </ListPanel>
      }
      detail={
        selected === "new" && can.create ? (
          <DisplayEditor key="new" display={null} stations={stations} />
        ) : current ? (
          <DisplayEditor key={current.id} display={current} stations={stations} />
        ) : (
          <DetailPlaceholder
            icon={<MonitorIcon className="size-5" />}
            title={d.pick}
            body={displays.length ? d.pickBody : d.none}
            action={can.create ? <AddButton href={`${base}&id=new`} label={d.new} /> : undefined}
          />
        )
      }
    />
  );
}

function DisplayEditor({ display, stations }: { display: Display | null; stations: Station[] }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const router = useRouter();
  const { pending, run } = useAction();
  const d = t.registers.display;
  const initial = {
    name: display?.name ?? "",
    description: display?.description ?? "",
    view: display?.view ?? ("READY" as Display["view"]),
    stationIds: [...(display?.stationIds ?? [])].sort(),
    zoom: display?.zoom ?? 100,
    autoScroll: display?.autoScroll ?? true,
    showAlert: display?.showAlert ?? true,
    alert: display?.alert ?? "",
  };
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const toggleStation = (id: string) =>
    set("stationIds", form.stationIds.includes(id) ? form.stationIds.filter((x) => x !== id) : [...form.stationIds, id].sort());

  const save = () => {
    if (!form.name.trim()) return setError(t.common.required);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      view: form.view,
      stationIds: form.stationIds,
      zoom: form.zoom,
      autoScroll: form.autoScroll,
      showAlert: form.showAlert,
      alert: form.alert.trim() || null,
    };
    if (display) run(() => updateDisplay(display.id, payload), d.saved);
    else run(() => createDisplay(payload), d.created, (c) => router.replace(`/manage/registers?tab=displays&id=${c.id}`, { scroll: false }));
  };

  return (
    <DetailCard
      title={display ? display.name : d.createTitle}
      subtitle={display?.description || undefined}
      footer={
        can.edit ? (
          <>
            <Button onClick={save} disabled={pending || (!dirty && !!display)}>
              {pending ? t.common.saving : display ? t.common.save : t.common.create}
            </Button>
            {display && can.delete && (
              <div className="ml-auto">
                <ConfirmDelete
                  name={display.name}
                  onConfirm={() =>
                    run(() => deleteDisplay(display.id), d.deleted, () => router.replace("/manage/registers?tab=displays", { scroll: false }))
                  }
                />
              </div>
            )}
          </>
        ) : undefined
      }
    >
      {!can.edit && <ReadOnlyNote />}
      <fieldset disabled={!can.edit} className="grid gap-7">
        <div className="grid gap-4">
          <Field label={d.name} htmlFor="dp-name" error={error}>
            <Input
              id="dp-name"
              value={form.name}
              placeholder={d.namePlaceholder}
              onChange={(e) => {
                setError(null);
                set("name", e.target.value);
              }}
              autoFocus={!display}
            />
          </Field>
          <Field label={d.description} htmlFor="dp-desc" optional={t.common.optional}>
            <Input id="dp-desc" value={form.description} maxLength={250} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </div>

        <FormSection title={d.view}>
          <div role="radiogroup" aria-label={d.view} className="grid gap-2 sm:grid-cols-3">
            {VIEWS.map((v) => {
              const on = form.view === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("view", v)}
                  className={cn(
                    "min-h-11 rounded-md border px-3 py-2.5 text-left text-sm font-semibold transition-colors",
                    on ? "border-foreground bg-yellow-soft" : "border-border hover:border-foreground/40"
                  )}
                >
                  {d.views[v]}
                </button>
              );
            })}
          </div>
        </FormSection>

        <FormSection title={d.stations} description={d.stationsHint}>
          {stations.length === 0 ? (
            <p className="text-sm text-muted-foreground">{d.noStations}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {stations.map((s) => {
                const on = form.stationIds.includes(s.id);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggleStation(s.id)}
                      className={cn(
                        "flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors pointer-coarse:h-11",
                        on ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40"
                      )}
                    >
                      {on && <CheckIcon className="size-3.5" strokeWidth={3} />}
                      {s.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </FormSection>

        <FormSection title={d.zoom}>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={DISPLAY_ZOOM_MIN}
              max={DISPLAY_ZOOM_MAX}
              step={10}
              value={form.zoom}
              aria-label={d.zoom}
              onChange={(e) => set("zoom", Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer accent-[var(--yellow)]"
            />
            <span className="w-14 text-right font-heading text-lg font-bold tabular">{form.zoom}%</span>
          </div>
        </FormSection>

        <div className="grid gap-3">
          <SwitchRow label={d.autoScroll} description={d.autoScrollHint} control={<Switch checked={form.autoScroll} onCheckedChange={(v) => set("autoScroll", v)} />} />
          <SwitchRow label={d.showAlert} description={d.showAlertHint} control={<Switch checked={form.showAlert} onCheckedChange={(v) => set("showAlert", v)} />} />
        </div>

        <Field label={d.alert} htmlFor="dp-alert" hint={d.alertHint} optional={t.common.optional}>
          <Textarea id="dp-alert" rows={2} maxLength={250} value={form.alert} onChange={(e) => set("alert", e.target.value)} />
        </Field>
      </fieldset>
    </DetailCard>
  );
}
