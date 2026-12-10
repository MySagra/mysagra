"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CarrotIcon, PlusIcon } from "lucide-react";
import { createIngredient, deleteIngredient, updateIngredient } from "@/actions/menu";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailCard, DetailPlaceholder, FormSection } from "@/components/common/detail-card";
import { Field } from "@/components/common/field";
import { ListDetail, ListEmpty, ListPanel, ListRow } from "@/components/common/list-detail";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Category, Ingredient } from "@/lib/types";

const base = "/manage/menu?view=ingredients";

export function IngredientsView({
  ingredients,
  categories,
  selected,
}: {
  ingredients: Ingredient[];
  categories: Category[];
  selected: string | null;
}) {
  const { t } = useI18n();
  const { can } = useSagra();
  const fmt = useFormat();
  const [query, setQuery] = useState("");
  const i18n = t.menu.ingredient;

  const usage = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of categories) for (const f of c.foods ?? []) for (const i of f.ingredients ?? []) m.set(i.id, (m.get(i.id) ?? 0) + 1);
    return m;
  }, [categories]);

  const sorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...ingredients]
      .filter((i) => !q || i.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [ingredients, query]);

  const current = ingredients.find((i) => i.id === selected) ?? null;

  return (
    <ListDetail
      hasSelection={!!selected}
      backHref={base}
      list={
        <ListPanel
          title={i18n.list}
          count={ingredients.length}
          addHref={can.edit ? `${base}&ing=new` : undefined}
          addLabel={i18n.new}
          search={query}
          onSearch={ingredients.length > 8 ? setQuery : undefined}
        >
          {sorted.length === 0 ? (
            <ListEmpty>{i18n.none}</ListEmpty>
          ) : (
            sorted.map((i) => (
              <ListRow key={i.id} href={`${base}&ing=${i.id}`} active={i.id === selected}>
                <span className="min-w-0 flex-1 truncate">{i.name}</span>
                {Number(i.surcharge) > 0 && <span className="text-xs text-muted-foreground tabular">+{fmt.money(i.surcharge)}</span>}
              </ListRow>
            ))
          )}
        </ListPanel>
      }
      detail={
        selected === "new" && can.edit ? (
          <IngredientEditor key="new" ingredient={null} usedIn={0} />
        ) : current ? (
          <IngredientEditor key={current.id} ingredient={current} usedIn={usage.get(current.id) ?? 0} />
        ) : (
          <DetailPlaceholder
            icon={<CarrotIcon className="size-5" />}
            title={i18n.pick}
            body={i18n.pickBody}
            action={
              can.edit ? (
                <Button asChild>
                  <Link href={`${base}&ing=new`} scroll={false}>
                    <PlusIcon />
                    {i18n.new}
                  </Link>
                </Button>
              ) : undefined
            }
          />
        )
      }
    />
  );
}

function IngredientEditor({ ingredient, usedIn }: { ingredient: Ingredient | null; usedIn: number }) {
  const { t } = useI18n();
  const { can, settings } = useSagra();
  const router = useRouter();
  const { pending, run } = useAction();
  const i18n = t.menu.ingredient;
  const initial = { name: ingredient?.name ?? "", surcharge: ingredient ? String(Number(ingredient.surcharge)) : "0" };
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const save = () => {
    const surcharge = Number(form.surcharge.replace(",", ".") || "0");
    if (!form.name.trim()) return setError(t.common.required);
    const payload = { name: form.name.trim(), surcharge: Number.isFinite(surcharge) && surcharge > 0 ? surcharge : 0 };
    if (ingredient) run(() => updateIngredient(ingredient.id, payload), i18n.saved);
    else run(() => createIngredient(payload), i18n.created, (c) => router.replace(`${base}&ing=${c.id}`, { scroll: false }));
  };

  return (
    <DetailCard
      title={ingredient ? ingredient.name : i18n.createTitle}
      subtitle={ingredient ? fill(i18n.usedIn, { n: usedIn }) : undefined}
      footer={
        can.edit ? (
          <>
            <Button onClick={save} disabled={pending || (!dirty && !!ingredient)}>
              {pending ? t.common.saving : ingredient ? t.common.save : t.common.create}
            </Button>
            {ingredient && can.delete && (
              <div className="ml-auto">
                <ConfirmDelete
                  name={ingredient.name}
                  onConfirm={() => run(() => deleteIngredient(ingredient.id), i18n.deleted, () => router.replace(base, { scroll: false }))}
                />
              </div>
            )}
          </>
        ) : undefined
      }
    >
      {!can.edit && <ReadOnlyNote />}
      <fieldset disabled={!can.edit}>
        <FormSection>
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <Field label={i18n.name} htmlFor="ing-name" error={error}>
              <Input
                id="ing-name"
                value={form.name}
                maxLength={100}
                placeholder={i18n.namePlaceholder}
                onChange={(e) => {
                  setError(null);
                  setForm({ ...form, name: e.target.value });
                }}
                autoFocus={!ingredient}
              />
            </Field>
            <Field label={i18n.surcharge} htmlFor="ing-surcharge" hint={i18n.surchargeHint}>
              <div className="relative">
                <Input
                  id="ing-surcharge"
                  inputMode="decimal"
                  value={form.surcharge}
                  onChange={(e) => setForm({ ...form, surcharge: e.target.value })}
                  className="pr-12 text-right tabular"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                  {settings.general.currency}
                </span>
              </div>
            </Field>
          </div>
        </FormSection>
      </fieldset>
    </DetailCard>
  );
}
