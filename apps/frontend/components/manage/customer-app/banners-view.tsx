"use client";

import { ImageCropDialog } from "@/components/common/image-crop-dialog";
import { useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarIcon, GalleryHorizontalIcon, HandshakeIcon, ImageIcon, UtensilsIcon } from "lucide-react";
import { toast } from "sonner";
import { deleteBanner, reorderBanners, saveBanner, uploadBannerImage, type BannerInput } from "@/actions/customer-app";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, DetailPlaceholder, FormSection } from "@/components/common/detail-card";
import { Field, NativeSelect } from "@/components/common/field";
import { ListDetail, ListEmpty, ListPanel } from "@/components/common/list-detail";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { ReorderList, RowActions } from "@/components/common/row-actions";
import { AddButton } from "@/components/manage/kitchen/kitchen-manager";
import { imageSrc } from "@/components/manage/menu/category-editor";
import { useSagra } from "@/components/shell/sagra-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { imageForm, usePendingImage } from "@/hooks/use-pending-image";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Banner, Food } from "@/lib/types";
import { fromLocalInput, toLocalInput } from "@/lib/datetime-input";
import { cn } from "@/lib/utils";

type BannerType = Banner["type"];
const TYPES: BannerType[] = ["EVENT", "SPONSOR", "FOOD"];
const TYPE_ICON = { EVENT: CalendarIcon, SPONSOR: HandshakeIcon, FOOD: UtensilsIcon } as const;
const BASE = "/manage/customer-app";

export function BannersView({ banners, foods, selected }: { banners: Banner[]; foods: Food[]; selected: string | null }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const b = t.customerApp.banner;
  const [order, setOrder] = useOptimistic(banners);
  const [, start] = useTransition();
  const current = banners.find((x) => x.id === selected) ?? null;

  const router = useRouter();
  const { run } = useAction();
  // Reorder mode: arrows, saved once at "Done"
  const [reordering, setReordering] = useState(false);
  const [deleting, setDeleting] = useState<Banner | null>(null);

  const finishReorder = (next: Banner[] | null) => {
    setReordering(false);
    if (!next) return;
    start(async () => {
      setOrder(next);
      const r = await reorderBanners(next);
      if (r.ok) toast.success(b.reordered);
      else toast.error(r.error);
    });
  };

  const remove = (banner: Banner) =>
    run(() => deleteBanner(banner.id), b.deleted, () => {
      if (selected === banner.id) router.replace(BASE, { scroll: false });
    });

  return (
    <ListDetail
      hasSelection={!!selected}
      backHref={BASE}
      list={
        reordering ? (
          <ListPanel title={b.list} count={banners.length}>
            <ReorderList items={order} name={(x) => x.label} onDone={finishReorder} />
          </ListPanel>
        ) : (
          <ListPanel title={b.list} count={banners.length} addHref={can.edit ? `${BASE}?id=new` : undefined} addLabel={b.new}>
            {deleting && <ConfirmDelete open onOpenChange={(o) => !o && setDeleting(null)} name={deleting.label} onConfirm={() => remove(deleting)} />}
            {order.length === 0 ? (
              <ListEmpty>{b.none}</ListEmpty>
            ) : (
              <ul>
                {order.map((banner) => {
                  const Icon = TYPE_ICON[banner.type];
                  const active = banner.id === selected;
                  return (
                    <li key={banner.id} className={cn("flex items-center border-b border-border pr-1 last:border-b-0", active ? "bg-yellow-soft" : "hover:bg-panel")}>
                      <Link
                        href={`${BASE}?id=${banner.id}`}
                        scroll={false}
                        aria-current={active ? "page" : undefined}
                        className={cn("flex min-h-12 min-w-0 flex-1 items-center gap-3 py-1.5 pr-2 pl-4 text-sm", active && "font-semibold")}
                      >
                        <span aria-hidden className="size-3 shrink-0 rounded-full border border-black/10" style={{ background: `#${banner.color}` }} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{banner.label}</span>
                          <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                            <Icon className="size-3" />
                            {b.types[banner.type]}
                          </span>
                        </span>
                      </Link>
                      <RowActions
                        name={banner.label}
                        className="mr-1"
                        onEdit={can.edit ? () => router.push(`${BASE}?id=${banner.id}`, { scroll: false }) : undefined}
                        onReorder={can.edit && order.length > 1 ? () => setReordering(true) : undefined}
                        onDelete={can.delete ? () => setDeleting(banner) : undefined}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </ListPanel>
        )
      }
      detail={
        selected === "new" && can.edit ? (
          <BannerEditor key="new" banner={null} foods={foods} position={banners.length} />
        ) : current ? (
          <BannerEditor key={current.id} banner={current} foods={foods} position={current.position} />
        ) : (
          <DetailPlaceholder
            icon={<GalleryHorizontalIcon className="size-5" />}
            title={b.pick}
            body={banners.length ? b.pickBody : b.none}
            action={can.edit ? <AddButton href={`${BASE}?id=new`} label={b.new} /> : undefined}
          />
        )
      }
    />
  );
}

const URL_RE = /^https?:\/\/\S+\.\S+$/;
const PHONE_RE = /^\+?[\d\s\-().]{6,20}$/;
const SWATCHES = ["fecc01", "111111", "e4572e", "2a9d8f", "3a86ff", "8338ec"];

type Errors = Partial<Record<"label" | "foodId" | "startsAt" | "endsAt" | "website" | "facebook" | "instagram" | "telephone", string>>;

function BannerEditor({ banner, foods, position }: { banner: Banner | null; foods: Food[]; position: number }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const router = useRouter();
  const { pending, run } = useAction();
  const b = t.customerApp.banner;
  const fileRef = useRef<HTMLInputElement>(null);

  const initial = {
    type: banner?.type ?? ("EVENT" as BannerType),
    label: banner?.label ?? "",
    title: banner?.title ?? "",
    description: banner?.description ?? "",
    foodId: banner?.foodId ?? "",
    startsAt: toLocalInput(banner?.startsAt),
    endsAt: toLocalInput(banner?.endsAt),
    visibleFrom: toLocalInput(banner?.visibleFrom),
    color: banner?.color ?? "fecc01",
    website: banner?.website ?? "",
    facebook: banner?.facebook ?? "",
    instagram: banner?.instagram ?? "",
    telephone: banner?.telephone ?? "",
  };
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  // A picked image waits here and goes up with Save or Create
  const image = usePendingImage();
  const fieldsDirty = JSON.stringify(form) !== JSON.stringify(initial);
  const dirty = fieldsDirty || !!image.file;
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = () => {
    const e: Errors = {};
    if (!form.label.trim()) e.label = t.common.required;
    if (form.type === "FOOD" && !form.foodId) e.foodId = t.common.required;
    if (form.type === "EVENT") {
      if (!form.startsAt) e.startsAt = b.eventDates;
      if (!form.endsAt) e.endsAt = b.eventDates;
    }
    if (form.startsAt && form.endsAt && form.startsAt >= form.endsAt) e.endsAt = b.datesOrder;
    if (form.type !== "FOOD") {
      for (const k of ["website", "facebook", "instagram"] as const) if (form[k].trim() && !URL_RE.test(form[k].trim())) e[k] = b.invalidUrl;
      if (form.telephone.trim() && !PHONE_RE.test(form.telephone.trim())) e.telephone = b.invalidPhone;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = () => {
    if (!validate()) return;
    const isFood = form.type === "FOOD";
    const opt = (v: string) => v.trim() || null;
    const payload: BannerInput = {
      type: form.type,
      label: form.label.trim(),
      position,
      title: opt(form.title),
      description: opt(form.description),
      foodId: isFood ? form.foodId : null,
      startsAt: fromLocalInput(form.startsAt),
      endsAt: fromLocalInput(form.endsAt),
      visibleFrom: fromLocalInput(form.visibleFrom) ?? new Date().toISOString(),
      color: form.color.replace(/^#/, ""),
      website: isFood ? null : opt(form.website),
      facebook: isFood ? null : opt(form.facebook),
      instagram: isFood ? null : opt(form.instagram),
      telephone: isFood ? null : opt(form.telephone),
    };
    const file = image.file;
    if (banner) {
      // Only what changed goes out: the fields with a PUT, the image with its own PATCH
      run(async () => {
        if (fieldsDirty) {
          const r = await saveBanner(banner.id, payload);
          if (!r.ok) return r;
        }
        if (file) {
          const r = await uploadBannerImage(banner.id, imageForm(file));
          if (!r.ok) return r;
        }
        return { ok: true as const, data: undefined };
      }, b.saved, image.clear);
    } else {
      // POST, then the image on the new banner. If only the image fails, the banner stays
      // created: it opens, the error says so and the image can be uploaded again from there.
      run(async () => {
        const r = await saveBanner(null, payload);
        if (r.ok && file) {
          const u = await uploadBannerImage(r.data.id, imageForm(file));
          if (!u.ok) toast.error(u.error);
        }
        return r;
      }, b.created, (c) => {
        image.clear();
        router.replace(`${BASE}?id=${c.id}`, { scroll: false });
      });
    }
  };

  const [cropping, setCropping] = useState<File | null>(null);
  const shownImage = image.preview ?? (banner?.image ? imageSrc(banner.image, "banners") : null);

  return (
    <DetailCard
      title={banner ? banner.label : b.createTitle}
      subtitle={banner?.title ?? undefined}
      badge={banner ? <Badge variant="muted">{b.types[banner.type]}</Badge> : undefined}
      footer={
        can.edit ? (
          <>
            <Button onClick={save} disabled={pending || (!dirty && !!banner)}>
              {pending ? t.common.saving : banner ? t.common.save : t.common.create}
            </Button>
            {banner && can.delete && (
              <div className="ml-auto">
                <ConfirmDelete name={banner.label} onConfirm={() => run(() => deleteBanner(banner.id), b.deleted, () => router.replace(BASE, { scroll: false }))} />
              </div>
            )}
          </>
        ) : undefined
      }
    >
      {!can.edit && <ReadOnlyNote />}
      <fieldset disabled={!can.edit} className="grid gap-7">
        <FormSection title={b.type}>
          <div role="radiogroup" aria-label={b.type} className="grid gap-2 sm:grid-cols-3">
            {TYPES.map((ty) => {
              const on = form.type === ty;
              const Icon = TYPE_ICON[ty];
              return (
                <button
                  key={ty}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("type", ty)}
                  className={cn(
                    "flex flex-col gap-1 rounded-md border p-3 text-left transition-colors",
                    on ? "border-foreground bg-yellow-soft" : "border-border hover:border-foreground/40"
                  )}
                >
                  <span className="flex items-center gap-2 font-heading text-sm font-bold">
                    <Icon className="size-4" />
                    {b.types[ty]}
                  </span>
                  <span className="text-xs text-muted-foreground">{b.typeHints[ty]}</span>
                </button>
              );
            })}
          </div>
        </FormSection>

        <div className="grid gap-4">
          <Field label={b.label} htmlFor="bn-label" hint={b.labelHint} error={errors.label}>
            <Input id="bn-label" value={form.label} maxLength={100} onChange={(e) => set("label", e.target.value)} autoFocus={!banner} />
          </Field>
          {form.type === "FOOD" && (
            <Field label={b.food} htmlFor="bn-food" error={errors.foodId}>
              <NativeSelect id="bn-food" value={form.foodId} onChange={(e) => set("foodId", e.target.value)}>
                <option value="">{b.foodPick}</option>
                {foods.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          <Field label={b.titleField} htmlFor="bn-title" optional={t.common.optional}>
            <Input id="bn-title" value={form.title} maxLength={100} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label={b.description} htmlFor="bn-desc" optional={t.common.optional}>
            <Textarea id="bn-desc" rows={3} value={form.description} maxLength={250} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={b.starts} htmlFor="bn-start" optional={form.type === "EVENT" ? undefined : t.common.optional} error={errors.startsAt}>
            <Input id="bn-start" type="datetime-local" value={form.startsAt} className="tabular" onChange={(e) => set("startsAt", e.target.value)} />
          </Field>
          <Field label={b.ends} htmlFor="bn-end" optional={form.type === "EVENT" ? undefined : t.common.optional} error={errors.endsAt}>
            <Input id="bn-end" type="datetime-local" value={form.endsAt} className="tabular" onChange={(e) => set("endsAt", e.target.value)} />
          </Field>
          <Field label={b.visibleFrom} htmlFor="bn-visible" hint={b.visibleFromHint} optional={t.common.optional}>
            <Input id="bn-visible" type="datetime-local" value={form.visibleFrom} className="tabular" onChange={(e) => set("visibleFrom", e.target.value)} />
          </Field>
          <Field label={b.color} htmlFor="bn-color">
            <div className="flex items-center gap-1.5">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`#${c}`}
                  aria-pressed={form.color.toLowerCase() === c}
                  onClick={() => set("color", c)}
                  className={cn(
                    "size-8 rounded-full border border-black/10 transition-transform pointer-coarse:size-10",
                    form.color.toLowerCase() === c && "ring-2 ring-foreground ring-offset-2 ring-offset-card"
                  )}
                  style={{ background: `#${c}` }}
                />
              ))}
              <label className="relative ml-1 size-8 cursor-pointer overflow-hidden rounded-full border border-dashed border-input pointer-coarse:size-10">
                <span className="sr-only">{b.color}</span>
                <input
                  id="bn-color"
                  type="color"
                  value={`#${form.color}`}
                  onChange={(e) => set("color", e.target.value.slice(1))}
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
                <span aria-hidden className="grid size-full place-items-center text-xs text-muted-foreground">+</span>
              </label>
            </div>
          </Field>
        </div>

        {form.type !== "FOOD" && (
          <FormSection title={b.contacts}>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["website", "facebook", "instagram"] as const).map((k) => (
                <Field key={k} label={b[k]} htmlFor={`bn-${k}`} optional={t.common.optional} error={errors[k]}>
                  <Input id={`bn-${k}`} type="url" inputMode="url" placeholder="https://" value={form[k]} onChange={(e) => set(k, e.target.value)} />
                </Field>
              ))}
              <Field label={b.telephone} htmlFor="bn-tel" optional={t.common.optional} error={errors.telephone}>
                <Input id="bn-tel" type="tel" inputMode="tel" value={form.telephone} onChange={(e) => set("telephone", e.target.value)} />
              </Field>
            </div>
          </FormSection>
        )}

        <FormSection title={b.image} description={b.imageHint}>
          <div className="flex flex-wrap items-center gap-4">
            {shownImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shownImage} alt="" className="h-20 w-36 rounded-md border border-border object-cover" />
            ) : (
              <span className="grid h-20 w-36 place-items-center rounded-md border border-dashed border-input text-muted-foreground">
                <ImageIcon className="size-5" />
              </span>
            )}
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
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={pending}>
              {shownImage ? b.replace : b.upload}
            </Button>
            {image.file && (
              <>
                <Button type="button" variant="ghost" onClick={image.clear} disabled={pending}>
                  {t.common.remove}
                </Button>
                <p className="basis-full text-xs text-muted-foreground">{banner ? b.imageOnSave : b.imageOnCreate}</p>
              </>
            )}
            <ImageCropDialog
              file={cropping}
              deferred
              ratios={[{ label: "16:9", value: 16 / 9 }]}
              onCancel={() => setCropping(null)}
              onConfirm={(f) => {
                setCropping(null);
                image.set(f);
              }}
            />
          </div>
        </FormSection>
        {banner && banner.visibleFrom && new Date(banner.visibleFrom) > new Date() && (
          <p className="text-sm text-muted-foreground">{fill(b.scheduled, { date: new Date(banner.visibleFrom).toLocaleDateString() })}</p>
        )}
      </fieldset>
    </DetailCard>
  );
}
