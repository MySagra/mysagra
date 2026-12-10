"use client";

import { ImageCropDialog } from "@/components/common/image-crop-dialog";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageUpIcon } from "lucide-react";
import { createCategory, deleteCategory, setCategorySeparateTicket, updateCategory, uploadCategoryImage } from "@/actions/menu";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, FormSection } from "@/components/common/detail-card";
import { Field, NativeSelect, SwitchRow } from "@/components/common/field";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { useSagra } from "@/components/shell/sagra-context";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Category, Printer, Station } from "@/lib/types";

export function CategoryEditor({
  category,
  stations,
  printers,
  nextPosition,
}: {
  category: Category | null;
  stations: Station[];
  printers: Printer[];
  nextPosition: number;
}) {
  const { t } = useI18n();
  const { can } = useSagra();
  const router = useRouter();
  const { pending, run } = useAction();
  const fileRef = useRef<HTMLInputElement>(null);

  const initial = {
    name: category?.name ?? "",
    stationId: category?.stationId ?? "",
    printerId: category?.printerId ?? "",
    available: category?.available ?? true,
  };
  const [form, setForm] = useState(initial);
  const [nameError, setNameError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const readOnly = !can.edit;
  const c = t.menu.category;

  const save = () => {
    if (!form.name.trim()) {
      setNameError(t.common.required);
      return;
    }
    const payload = {
      name: form.name.trim(),
      available: form.available,
      stationId: form.stationId || null,
      printerId: form.printerId || null,
    };
    if (category) {
      run(() => updateCategory(category.id, { ...payload, position: category.position }), c.saved);
    } else {
      run(() => createCategory({ ...payload, position: nextPosition }), c.created, (created) =>
        router.replace(`/manage/menu?cat=${created.id}`, { scroll: false })
      );
    }
  };

  const [cropping, setCropping] = useState<File | null>(null);
  const onImage = (file: File | undefined) => {
    if (!file || !category) return;
    const fd = new FormData();
    fd.append("image", file);
    run(() => uploadCategoryImage(category.id, fd), c.imageUploaded);
  };

  const foods = category?.foods ?? [];
  const allOn = foods.length > 0 && foods.every((f) => f.separateTicket);
  const allOff = foods.every((f) => !f.separateTicket);
  // A button with nothing to change stays clickable, so a click can say why instead of doing nothing
  const [sameOpen, setSameOpen] = useState<"on" | "off" | null>(null);
  const setSeparate = (value: boolean) => {
    if (!category) return;
    if (value ? allOn : allOff) return setSameOpen(value ? "on" : "off");
    run(() => setCategorySeparateTicket(category.id, value), c.separateUpdated);
  };

  return (
    <DetailCard
      title={category ? category.name : c.createTitle}
      subtitle={category ? fill(c.dishCount, { n: foods.length }) : undefined}
      badge={category && !category.available ? <Badge variant="danger">{t.live.categoryIsSoldOut}</Badge> : undefined}
      footer={
        readOnly ? undefined : (
          <>
            <Button onClick={save} disabled={pending || (!dirty && !!category)}>
              {pending ? t.common.saving : category ? t.common.save : t.common.create}
            </Button>
            {category && (
              <Button variant="ghost" disabled={!dirty} onClick={() => setForm(initial)}>
                {t.common.discard}
              </Button>
            )}
            {category && can.delete && (
              <div className="ml-auto">
                <ConfirmDelete
                  name={category.name}
                  body={foods.length ? c.deleteBody : undefined}
                  onConfirm={() => run(() => deleteCategory(category.id), c.deleted, () => router.replace("/manage/menu", { scroll: false }))}
                />
              </div>
            )}
          </>
        )
      }
    >
      {readOnly && <ReadOnlyNote />}
      <fieldset disabled={readOnly} className="grid gap-7">
        <FormSection>
          <Field label={c.name} htmlFor="cat-name" error={nameError}>
            <Input
              id="cat-name"
              value={form.name}
              maxLength={100}
              placeholder={c.namePlaceholder}
              aria-invalid={!!nameError}
              onChange={(e) => {
                setNameError(null);
                setForm({ ...form, name: e.target.value });
              }}
              autoFocus={!category}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={c.station} htmlFor="cat-station" hint={c.stationHint}>
              <NativeSelect id="cat-station" value={form.stationId} onChange={(e) => setForm({ ...form, stationId: e.target.value })}>
                <option value="">{c.noStation}</option>
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={c.printer} htmlFor="cat-printer" hint={c.printerHint}>
              <NativeSelect id="cat-printer" value={form.printerId} onChange={(e) => setForm({ ...form, printerId: e.target.value })}>
                <option value="">{c.noPrinter}</option>
                {printers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <SwitchRow
            label={c.available}
            description={c.availableHint}
            control={<Switch checked={form.available} onCheckedChange={(v) => setForm({ ...form, available: v })} />}
          />
        </FormSection>

        {category && (
          <FormSection title={c.image} description={c.imageHint}>
            <div className="flex items-center gap-4">
              {category.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageSrc(category.image, "categories")} alt="" className="size-20 rounded-md border border-border object-cover" />
              ) : (
                <span className="grid size-20 place-items-center rounded-md border border-dashed border-border text-muted-foreground">
                  <ImageUpIcon className="size-5" />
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
              <Button variant="outline" type="button" onClick={() => fileRef.current?.click()} disabled={pending}>
                {category.image ? c.changeImage : c.uploadImage}
              </Button>
              <ImageCropDialog
                file={cropping}
                ratios={[{ label: "1:1", value: 1 }]}
                maxWidth={1200}
                onCancel={() => setCropping(null)}
                onConfirm={(f) => {
                  setCropping(null);
                  onImage(f);
                }}
              />
            </div>
          </FormSection>
        )}

        {category && foods.length > 0 && (
          <FormSection title={c.separateTicket} description={c.separateTicketHint}>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                type="button"
                aria-disabled={allOn}
                className={cn(allOn && "cursor-not-allowed opacity-50")}
                onClick={() => setSeparate(true)}
              >
                {c.separateOn}
              </Button>
              <Button
                variant="outline"
                type="button"
                aria-disabled={allOff}
                className={cn(allOff && "cursor-not-allowed opacity-50")}
                onClick={() => setSeparate(false)}
              >
                {c.separateOff}
              </Button>
            </div>
            <AlertDialog open={!!sameOpen} onOpenChange={(open) => !open && setSameOpen(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{c.separateSameTitle}</AlertDialogTitle>
                  <AlertDialogDescription>{sameOpen === "on" ? c.separateAllOn : c.separateAllOff}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogAction>{c.separateSameOk}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </FormSection>
        )}
      </fieldset>
    </DetailCard>
  );
}

/** Uploaded files are served by the backend under /uploads; the panel proxies them. */
export function imageSrc(path: string, folder?: "categories" | "banners") {
  // categories and banners store the bare file name, the folder comes from the entity
  if (folder && !path.includes("/")) return `/api/images/${folder}/${path}`;
  if (/^https?:\/\//.test(path)) {
    try {
      const u = new URL(path);
      return u.pathname.startsWith("/uploads/") ? `/api/images/${u.pathname.slice("/uploads/".length)}` : path;
    } catch {
      return path;
    }
  }
  return `/api/images/${path.replace(/^\/?(uploads\/)?/, "")}`;
}
