"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChefHatIcon, CheckIcon, PlusIcon, PrinterIcon } from "lucide-react";
import { createPrinter, createStation, deletePrinter, deleteStation, setStationCategories, updatePrinter, updateStation } from "@/actions/devices";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, DetailPlaceholder, FormSection } from "@/components/common/detail-card";
import { Field } from "@/components/common/field";
import { ListDetail, ListEmpty, ListPanel, ListRow } from "@/components/common/list-detail";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { SegmentedTabs } from "@/components/common/segmented-tabs";
import { useSagra } from "@/components/shell/sagra-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Category, Printer, Station } from "@/lib/types";
import { cn } from "@/lib/utils";

export function KitchenManager({
  tab,
  selected,
  stations,
  printers,
  categories,
}: {
  tab: "stations" | "printers";
  selected: string | null;
  stations: Station[];
  printers: Printer[];
  categories: Category[];
}) {
  const { t } = useI18n();
  return (
    <PageBody>
      <PageHeader
        title={t.kitchen.title}
        description={t.kitchen.subtitle}
        actions={
          <SegmentedTabs
            label={t.kitchen.title}
            active={tab}
            items={[
              { id: "stations", label: t.kitchen.tabStations, href: "/manage/kitchen", count: stations.length },
              { id: "printers", label: t.kitchen.tabPrinters, href: "/manage/kitchen?tab=printers", count: printers.length },
            ]}
          />
        }
      />
      <div className="mt-6">
        {tab === "stations" ? (
          <StationsView stations={stations} categories={categories} selected={selected} />
        ) : (
          <PrintersView printers={printers} selected={selected} />
        )}
      </div>
    </PageBody>
  );
}

// Stations ---------------------------------------------------------------------

function StationsView({ stations, categories, selected }: { stations: Station[]; categories: Category[]; selected: string | null }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const s = t.kitchen.station;
  const base = "/manage/kitchen";
  const current = stations.find((x) => x.id === selected) ?? null;
  const countFor = (id: string) => categories.filter((c) => c.stationId === id).length;

  return (
    <ListDetail
      hasSelection={!!selected}
      backHref={base}
      list={
        <ListPanel title={s.list} count={stations.length} addHref={can.create ? `${base}?id=new` : undefined} addLabel={s.new}>
          {stations.length === 0 ? (
            <ListEmpty>{s.none}</ListEmpty>
          ) : (
            stations.map((st) => (
              <ListRow key={st.id} href={`${base}?id=${st.id}`} active={st.id === selected}>
                <span className="min-w-0 flex-1 truncate">{st.name}</span>
                <span className="text-xs text-muted-foreground tabular">{fill(s.count, { n: countFor(st.id) })}</span>
              </ListRow>
            ))
          )}
        </ListPanel>
      }
      detail={
        selected === "new" && can.create ? (
          <StationEditor key="new" station={null} stations={stations} categories={categories} />
        ) : current ? (
          <StationEditor key={current.id} station={current} stations={stations} categories={categories} />
        ) : (
          <DetailPlaceholder
            icon={<ChefHatIcon className="size-5" />}
            title={s.pick}
            body={stations.length ? s.pickBody : s.none}
            action={can.create ? <AddButton href={`${base}?id=new`} label={s.new} /> : undefined}
          />
        )
      }
    />
  );
}

function StationEditor({ station, stations, categories }: { station: Station | null; stations: Station[]; categories: Category[] }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const router = useRouter();
  const { pending, run } = useAction();
  const s = t.kitchen.station;
  const assigned = station ? categories.filter((c) => c.stationId === station.id).map((c) => c.id).sort() : [];
  const initial = { name: station?.name ?? "", categories: assigned };
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const toggle = (id: string) =>
    setForm((f) => ({ ...f, categories: f.categories.includes(id) ? f.categories.filter((x) => x !== id) : [...f.categories, id].sort() }));

  const save = () => {
    if (!form.name.trim()) return setError(t.common.required);
    run(async () => {
      const r = station ? await updateStation(station.id, { name: form.name.trim() }) : await createStation({ name: form.name.trim() });
      if (!r.ok) return r;
      const id = station?.id ?? r.data.id;
      const add = form.categories.filter((c) => !assigned.includes(c));
      const remove = assigned.filter((c) => !form.categories.includes(c));
      if (add.length || remove.length) {
        const a = await setStationCategories(id, add, remove);
        if (!a.ok) return a;
      }
      return { ok: true as const, data: id };
    }, station ? s.saved : s.created, (id) => {
      if (!station) router.replace(`/manage/kitchen?id=${id}`, { scroll: false });
    });
  };

  const stationName = (id: string | null | undefined) => stations.find((x) => x.id === id)?.name;

  return (
    <DetailCard
      title={station ? station.name : s.createTitle}
      subtitle={station ? fill(s.count, { n: assigned.length }) : undefined}
      footer={
        can.edit ? (
          <>
            <Button onClick={save} disabled={pending || (!dirty && !!station)}>
              {pending ? t.common.saving : station ? t.common.save : t.common.create}
            </Button>
            {station && can.delete && (
              <div className="ml-auto">
                <ConfirmDelete
                  name={station.name}
                  onConfirm={() => run(() => deleteStation(station.id), s.deleted, () => router.replace("/manage/kitchen", { scroll: false }))}
                />
              </div>
            )}
          </>
        ) : undefined
      }
    >
      {!can.edit && <ReadOnlyNote />}
      <fieldset disabled={!can.edit} className="grid gap-7">
        <Field label={s.name} htmlFor="st-name" error={error}>
          <Input
            id="st-name"
            value={form.name}
            placeholder={s.namePlaceholder}
            onChange={(e) => {
              setError(null);
              setForm({ ...form, name: e.target.value });
            }}
            autoFocus={!station}
          />
        </Field>
        <FormSection title={s.categories} description={s.categoriesHint}>
          {categories.length === 0 ? (
            <p className="text-sm text-muted-foreground">{s.noCategories}</p>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {categories.map((c) => {
                const on = form.categories.includes(c.id);
                const other = !on && c.stationId && c.stationId !== station?.id ? stationName(c.stationId) : null;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(c.id)}
                      className={cn(
                        "flex min-h-11 w-full items-center gap-3 rounded-md border px-3 text-left text-sm transition-colors",
                        on ? "border-foreground bg-yellow-soft font-semibold" : "border-border hover:border-foreground/40"
                      )}
                    >
                      <span className={cn("grid size-4 shrink-0 place-items-center rounded-[4px] border", on ? "border-foreground bg-foreground text-background" : "border-input")}>
                        {on && <CheckIcon className="size-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      {other && <span className="text-xs font-normal text-muted-foreground">{fill(s.elsewhere, { name: other })}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </FormSection>
      </fieldset>
    </DetailCard>
  );
}

// Printers ---------------------------------------------------------------------

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

function PrintersView({ printers, selected }: { printers: Printer[]; selected: string | null }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const p = t.kitchen.printer;
  const base = "/manage/kitchen?tab=printers";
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
  const p = t.kitchen.printer;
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
    else run(() => createPrinter(payload), p.created, (c) => router.replace(`/manage/kitchen?tab=printers&id=${c.id}`, { scroll: false }));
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
                  onConfirm={() => run(() => deletePrinter(printer.id), p.deleted, () => router.replace("/manage/kitchen?tab=printers", { scroll: false }))}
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
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <Field label={p.ip} htmlFor="pr-ip" hint={p.ipHint} error={errors.ip}>
            <Input id="pr-ip" inputMode="decimal" value={form.ip} placeholder="192.168.1.50" className="tabular" onChange={(e) => setForm({ ...form, ip: e.target.value })} />
          </Field>
          <Field label={p.port} htmlFor="pr-port">
            <Input id="pr-port" inputMode="numeric" value={form.port} className="tabular" onChange={(e) => setForm({ ...form, port: e.target.value.replace(/\D/g, "") })} />
          </Field>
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
    <Badge variant={status === "ONLINE" ? "success" : status === "ERROR" ? "danger" : "warning"}>{t.kitchen.printer.statuses[status]}</Badge>
  );
}

export function AddButton({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild>
      <Link href={href} scroll={false}>
        <PlusIcon />
        {label}
      </Link>
    </Button>
  );
}
