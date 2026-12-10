"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, PlusIcon, SearchIcon } from "lucide-react";
import { createFood, createIngredient, deleteFood, updateFood } from "@/actions/menu";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, FormSection } from "@/components/common/detail-card";
import { Field, NativeSelect, SwitchRow } from "@/components/common/field";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Category, Food, Ingredient, Printer } from "@/lib/types";
import { cn } from "@/lib/utils";

export function DishEditor({
  food,
  categoryId,
  categories,
  ingredients,
  printers,
}: {
  food: Food | null;
  categoryId: string;
  categories: Category[];
  ingredients: Ingredient[];
  printers: Printer[];
}) {
  const { t } = useI18n();
  const { can, settings } = useSagra();
  const fmt = useFormat();
  const router = useRouter();
  const { pending, run } = useAction();
  const d = t.menu.dish;

  const initial = {
    name: food?.name ?? "",
    description: food?.description ?? "",
    price: food ? String(Number(food.price)) : "",
    categoryId: food?.categoryId ?? categoryId,
    printerId: food?.printerId ?? "",
    available: food?.available ?? true,
    separateTicket: food?.separateTicket ?? false,
    ingredients: (food?.ingredients ?? []).map((i) => i.id).sort(),
  };
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});
  const [ingQuery, setIngQuery] = useState("");
  // Created from this form: shown and ticked at once, before the refreshed list arrives
  const [added, setAdded] = useState<Ingredient[]>([]);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const readOnly = !can.edit;

  const allIngredients = useMemo(
    () => [...ingredients, ...added.filter((a) => !ingredients.some((i) => i.id === a.id))],
    [ingredients, added]
  );
  const query = ingQuery.trim();
  const filteredIngredients = useMemo(() => {
    const q = query.toLowerCase();
    return q ? allIngredients.filter((i) => i.name.toLowerCase().includes(q)) : allIngredients;
  }, [allIngredients, query]);
  const canCreateIngredient =
    can.create && query.length > 0 && !allIngredients.some((i) => i.name.toLowerCase() === query.toLowerCase());

  const addNewIngredient = () => {
    if (!canCreateIngredient) return;
    const name = query.slice(0, 100);
    run(() => createIngredient({ name, surcharge: 0 }), fill(d.ingredientCreated, { name }), (ing) => {
      setAdded((a) => [...a, ing]);
      setForm((f) => ({ ...f, ingredients: [...f.ingredients, ing.id].sort() }));
      setIngQuery("");
    });
  };

  const toggleIngredient = (id: string) =>
    setForm((f) => ({
      ...f,
      ingredients: f.ingredients.includes(id) ? f.ingredients.filter((x) => x !== id) : [...f.ingredients, id].sort(),
    }));

  const save = () => {
    const price = Number(form.price.replace(",", "."));
    const next: typeof errors = {};
    if (!form.name.trim()) next.name = t.common.required;
    if (!Number.isFinite(price) || price < 0.01) next.price = d.invalidPrice;
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price: Math.round(price * 100) / 100,
      categoryId: form.categoryId,
      printerId: form.printerId || null,
      available: form.available,
      separateTicket: form.separateTicket,
      ingredients: form.ingredients.map((id) => ({ id })),
    };
    if (food) {
      run(() => updateFood(food.id, payload), d.saved, (saved) => {
        if (saved.categoryId !== categoryId) router.replace(`/manage/menu?cat=${saved.categoryId}&food=${saved.id}`, { scroll: false });
      });
    } else {
      run(() => createFood(payload), d.created, (created) =>
        router.replace(`/manage/menu?cat=${created.categoryId}&food=${created.id}`, { scroll: false })
      );
    }
  };

  return (
    <DetailCard
      title={food ? food.name : d.createTitle}
      subtitle={food ? `${categories.find((c) => c.id === food.categoryId)?.name ?? ""} · ${fmt.money(food.price)}` : undefined}
      badge={food && !food.available ? <Badge variant="danger">{t.live.soldOut}</Badge> : undefined}
      footer={
        readOnly ? undefined : (
          <>
            <Button onClick={save} disabled={pending || (!dirty && !!food)}>
              {pending ? t.common.saving : food ? t.common.save : t.common.create}
            </Button>
            {food && (
              <Button variant="ghost" disabled={!dirty} onClick={() => setForm(initial)}>
                {t.common.discard}
              </Button>
            )}
            {food && can.delete && (
              <div className="ml-auto">
                <ConfirmDelete
                  name={food.name}
                  onConfirm={() => run(() => deleteFood(food.id), d.deleted, () => router.replace(`/manage/menu?cat=${categoryId}`, { scroll: false }))}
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
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <Field label={d.name} htmlFor="dish-name" error={errors.name}>
              <Input
                id="dish-name"
                value={form.name}
                maxLength={100}
                placeholder={d.namePlaceholder}
                aria-invalid={!!errors.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoFocus={!food}
              />
            </Field>
            <Field label={d.price} htmlFor="dish-price" error={errors.price}>
              <div className="relative">
                <Input
                  id="dish-price"
                  inputMode="decimal"
                  value={form.price}
                  aria-invalid={!!errors.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="pr-12 text-right tabular"
                  placeholder="0,00"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                  {settings.general.currency}
                </span>
              </div>
            </Field>
          </div>
          <Field label={d.description} htmlFor="dish-desc" hint={d.descriptionHint} optional={t.common.optional}>
            <Textarea id="dish-desc" value={form.description} maxLength={250} rows={2} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={d.category} htmlFor="dish-cat">
              <NativeSelect id="dish-cat" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={d.printer} htmlFor="dish-printer" hint={d.printerHint}>
              <NativeSelect id="dish-printer" value={form.printerId} onChange={(e) => setForm({ ...form, printerId: e.target.value })}>
                <option value="">{d.printerInherit}</option>
                {printers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <SwitchRow
              label={d.available}
              description={d.availableHint}
              control={<Switch checked={form.available} onCheckedChange={(v) => setForm({ ...form, available: v })} />}
            />
            <SwitchRow
              label={d.separateTicket}
              description={d.separateTicketHint}
              control={<Switch checked={form.separateTicket} onCheckedChange={(v) => setForm({ ...form, separateTicket: v })} />}
            />
          </div>
        </FormSection>

        <FormSection title={d.ingredients} description={d.ingredientsHint}>
          <div className="rounded-md border border-border">
            <div className="flex items-center gap-3 border-b border-border px-3 py-2">
              <SearchIcon className="size-4 text-muted-foreground" />
              <input
                type="search"
                value={ingQuery}
                onChange={(e) => setIngQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canCreateIngredient) {
                    e.preventDefault();
                    addNewIngredient();
                  }
                }}
                placeholder={d.searchIngredients}
                aria-label={d.searchIngredients}
                className="h-8 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              <span className="text-xs text-muted-foreground tabular">{fill(d.selectedIngredients, { n: form.ingredients.length })}</span>
            </div>
            <ul className="grid h-64 content-start gap-0.5 overflow-y-auto overscroll-contain p-1.5 sm:grid-cols-2">
              {canCreateIngredient && (
                <li className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={addNewIngredient}
                    disabled={pending}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-sm border border-dashed border-foreground/30 px-2.5 py-1.5 text-left text-sm transition-colors hover:border-foreground hover:bg-yellow-soft disabled:opacity-60"
                  >
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-background">
                      <PlusIcon className="size-3.5" strokeWidth={3} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{fill(d.createIngredient, { name: query })}</span>
                      <span className="block text-xs text-muted-foreground">{d.createIngredientHint}</span>
                    </span>
                    <kbd className="hidden rounded border border-border px-1.5 text-[11px] text-muted-foreground sm:inline">↵</kbd>
                  </button>
                </li>
              )}
              {allIngredients.length === 0 && !query && (
                <li className="px-2.5 py-3 text-sm text-muted-foreground sm:col-span-2">{d.noIngredients}</li>
              )}
              {filteredIngredients.map((ing) => {
                const on = form.ingredients.includes(ing.id);
                return (
                  <li key={ing.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggleIngredient(ing.id)}
                      className={cn(
                        "flex min-h-10 w-full items-center gap-2.5 rounded-sm px-2.5 text-left text-sm transition-colors",
                        on ? "bg-yellow-soft font-semibold" : "hover:bg-panel"
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-4 shrink-0 place-items-center rounded-[4px] border",
                          on ? "border-foreground bg-foreground text-background" : "border-input"
                        )}
                      >
                        {on && <CheckIcon className="size-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{ing.name}</span>
                      {Number(ing.surcharge) > 0 && (
                        <span className="text-xs text-muted-foreground tabular">+{fmt.money(ing.surcharge)}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </FormSection>
      </fieldset>
    </DetailCard>
  );
}
