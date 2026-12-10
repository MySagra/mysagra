"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChefHatIcon, CheckIcon, MonitorIcon, PlusIcon } from "lucide-react";
import { DISPLAY_ZOOM_MAX, DISPLAY_ZOOM_MIN } from "@mysagra/schemas";
import { createDisplay, createStation, deleteDisplay, deleteStation, setStationCategories, updateDisplay, updateStation } from "@/actions/devices";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, DetailPlaceholder, FormSection } from "@/components/common/detail-card";
import { Field, SwitchRow } from "@/components/common/field";
import { ListDetail, ListEmpty, ListPanel, ListRow } from "@/components/common/list-detail";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { SegmentedTabs } from "@/components/common/segmented-tabs";
import { useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Category, Display, Station } from "@/lib/types";
import { cn } from "@/lib/utils";

export function KitchenManager({
  tab,
  selected,
  stations,
  displays,
  categories,
}: {
  tab: "stations" | "displays";
  selected: string | null;
  stations: Station[];
  displays: Display[];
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
              { id: "displays", label: t.kitchen.tabDisplays, href: "/manage/kitchen?tab=displays", count: displays.length },
            ]}
          />
        }
      />
      <div className="mt-6">
        {tab === "stations" ? (
          <StationsView stations={stations} categories={categories} selected={selected} />
        ) : (
          <DisplaysView displays={displays} stations={stations} selected={selected} />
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

// Displays ---------------------------------------------------------------------

const VIEWS = ["READY", "PREPARING", "HYBRID"] as const;

function DisplaysView({ displays, stations, selected }: { displays: Display[]; stations: Station[]; selected: string | null }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const d = t.kitchen.display;
  const base = "/manage/kitchen?tab=displays";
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
  const d = t.kitchen.display;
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
    else run(() => createDisplay(payload), d.created, (c) => router.replace(`/manage/kitchen?tab=displays&id=${c.id}`, { scroll: false }));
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
                    run(() => deleteDisplay(display.id), d.deleted, () => router.replace("/manage/kitchen?tab=displays", { scroll: false }))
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
