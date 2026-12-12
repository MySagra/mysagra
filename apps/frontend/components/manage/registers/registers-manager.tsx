"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PrinterIcon, WalletIcon } from "lucide-react";
import {
  createCashRegister,
  createPrinter,
  deleteCashRegister,
  deletePrinter,
  setCashRegisterEnabled,
  updateCashRegister,
  updatePrinter,
} from "@/actions/devices";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, DetailPlaceholder } from "@/components/common/detail-card";
import { Field, NativeSelect, SwitchRow } from "@/components/common/field";
import { IpInput } from "@/components/common/ip-input";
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
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { CashRegister, Printer } from "@/lib/types";

export function RegistersManager({
  tab,
  selected,
  registers,
  printers,
}: {
  tab: "registers" | "printers";
  selected: string | null;
  registers: CashRegister[];
  printers: Printer[];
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
              { id: "printers", label: t.registers.tabPrinters, href: "/manage/registers?tab=printers", count: printers.length },
            ]}
          />
        }
      />
      <div className="mt-6">
        {tab === "registers" ? (
          <RegistersView registers={registers} printers={printers} selected={selected} />
        ) : (
          <PrintersView printers={printers} selected={selected} />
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

// Printers ---------------------------------------------------------------------

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

function PrintersView({ printers, selected }: { printers: Printer[]; selected: string | null }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const p = t.registers.printer;
  const base = "/manage/registers?tab=printers";
  const current = printers.find((x) => x.id === selected) ?? null;

  return (
    <ListDetail
      hasSelection={!!selected}
      backHref={base}
      list={
        <ListPanel title={p.list} count={printers.length} addHref={can.create ? `${base}&id=new` : undefined} addLabel={p.new}>
          {printers.length === 0 ? (
            <ListEmpty>{p.none}</ListEmpty>
          ) : (
            printers.map((pr) => (
              <ListRow key={pr.id} href={`${base}&id=${pr.id}`} active={pr.id === selected}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{pr.name}</span>
                  <span className="block text-xs font-normal text-muted-foreground tabular">
                    {pr.ip}:{pr.port}
                  </span>
                </span>
                {pr.status !== "ONLINE" && <PrinterStatusBadge status={pr.status} />}
              </ListRow>
            ))
          )}
        </ListPanel>
      }
      detail={
        selected === "new" && can.create ? (
          <PrinterEditor key="new" printer={null} />
        ) : current ? (
          <PrinterEditor key={current.id} printer={current} />
        ) : (
          <DetailPlaceholder
            icon={<PrinterIcon className="size-5" />}
            title={p.pick}
            body={printers.length ? p.pickBody : p.none}
            action={can.create ? <AddButton href={`${base}&id=new`} label={p.new} /> : undefined}
          />
        )
      }
    />
  );
}

function PrinterEditor({ printer }: { printer: Printer | null }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const router = useRouter();
  const { pending, run } = useAction();
  const p = t.registers.printer;
  const initial = {
    name: printer?.name ?? "",
    ip: printer?.ip ?? "",
    port: String(printer?.port ?? 9100),
    description: printer?.description ?? "",
  };
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<{ name?: string; ip?: string }>({});
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const save = () => {
    const next: typeof errors = {};
    if (!form.name.trim()) next.name = t.common.required;
    if (!IPV4.test(form.ip.trim())) next.ip = p.invalidIp;
    setErrors(next);
    if (Object.keys(next).length) return;
    const payload = {
      name: form.name.trim(),
      ip: form.ip.trim(),
      port: Number(form.port) || 9100,
      description: form.description.trim(),
      status: printer?.status ?? ("ONLINE" as const),
    };
    if (printer) run(() => updatePrinter(printer.id, payload), p.saved);
    else run(() => createPrinter(payload), p.created, (c) => router.replace(`/manage/registers?tab=printers&id=${c.id}`, { scroll: false }));
  };

  return (
    <DetailCard
      title={printer ? printer.name : p.createTitle}
      subtitle={printer ? `${printer.ip}:${printer.port}` : undefined}
      badge={printer ? <PrinterStatusBadge status={printer.status} /> : undefined}
      footer={
        can.admin ? (
          <>
            <Button onClick={save} disabled={pending || (!dirty && !!printer)}>
              {pending ? t.common.saving : printer ? t.common.save : t.common.create}
            </Button>
            {printer && can.delete && (
              <div className="ml-auto">
                <ConfirmDelete
                  name={printer.name}
                  onConfirm={() => run(() => deletePrinter(printer.id), p.deleted, () => router.replace("/manage/registers?tab=printers", { scroll: false }))}
                />
              </div>
            )}
          </>
        ) : undefined
      }
    >
      {!can.admin && <ReadOnlyNote />}
      <fieldset disabled={!can.admin} className="grid gap-4">
        <Field label={p.name} htmlFor="pr-name" error={errors.name}>
          <Input id="pr-name" value={form.name} placeholder={p.namePlaceholder} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus={!printer} />
        </Field>
        {/* The four IP boxes need room: the port moves under them when the card is narrow */}
        <div className="flex flex-wrap gap-4">
          <div className="min-w-[16rem] flex-1">
          <Field label={p.ip} htmlFor="pr-ip" hint={p.ipHint} error={errors.ip}>
            <IpInput
              id="pr-ip"
              value={form.ip}
              invalid={!!errors.ip}
              onChange={(ip) => {
                setForm((f) => ({ ...f, ip }));
                setErrors((e) => ({ ...e, ip: undefined }));
              }}
            />
          </Field>
          </div>
          <div className="w-32">
          <Field label={p.port} htmlFor="pr-port">
            <Input id="pr-port" inputMode="numeric" value={form.port} className="tabular" onChange={(e) => setForm({ ...form, port: e.target.value.replace(/\D/g, "") })} />
          </Field>
          </div>
        </div>
        <Field label={p.description} htmlFor="pr-desc" optional={t.common.optional}>
          <Input id="pr-desc" value={form.description} maxLength={250} placeholder={p.descriptionPlaceholder} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </fieldset>
    </DetailCard>
  );
}

function PrinterStatusBadge({ status }: { status: Printer["status"] }) {
  const { t } = useI18n();
  return (
    <Badge variant={status === "ONLINE" ? "success" : status === "ERROR" ? "danger" : "warning"}>{t.registers.printer.statuses[status]}</Badge>
  );
}
