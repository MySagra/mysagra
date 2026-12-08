"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { CircleSlashIcon, UtensilsCrossedIcon } from "lucide-react";
import { toast } from "sonner";
import { setCategoryAvailability, setFoodAvailability } from "@/actions/menu";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Category, Food } from "@/lib/types";
import { cn } from "@/lib/utils";

type Override = { kind: "food" | "category"; id: string; available: boolean };

/**
 * The night's most frequent action: one tap marks a dish sold out, one tap brings it back.
 * No confirmation; every change offers Undo instead.
 */
export function SoldOutBoard({
  categories,
  className,
}: {
  categories: Category[];
  className?: string;
}) {
  const { t } = useI18n();
  const { can } = useSagra();
  const [categoryId, setCategoryId] = useState<string | "all" | "soldout">(
    "all",
  );
  const [, startTransition] = useTransition();

  const [view, applyOverrides] = useOptimistic(
    categories,
    (state: Category[], ops: Override[]) =>
      ops.reduce(
        (cats, o) =>
          cats.map((c) =>
            o.kind === "category"
              ? c.id === o.id
                ? { ...c, available: o.available }
                : c
              : {
                  ...c,
                  foods: c.foods?.map((f) =>
                    f.id === o.id ? { ...f, available: o.available } : f,
                  ),
                },
          ),
        state,
      ),
  );

  /**
   * Applies a set of changes at once. Dishes go first and the category last, so reopening a
   * category never shows, even for a moment, the dishes that should stay sold out.
   */
  const apply = (ops: Override[], message?: string, undo?: Override[]) => {
    startTransition(async () => {
      applyOverrides(ops);
      const send = (o: Override) =>
        o.kind === "food"
          ? setFoodAvailability(o.id, o.available)
          : setCategoryAvailability(o.id, o.available);
      const foods = await Promise.all(
        ops.filter((o) => o.kind === "food").map(send),
      );
      const cats = await Promise.all(
        ops.filter((o) => o.kind === "category").map(send),
      );
      const failed = [...foods, ...cats].find((r) => !r.ok);
      if (failed && !failed.ok) {
        toast.error(failed.error);
        return;
      }
      if (message && undo)
        toast(message, {
          action: { label: t.common.undo, onClick: () => apply(undo, message) },
        });
    });
  };

  const toggleCategory = (category: Category) => {
    const o: Override = {
      kind: "category",
      id: category.id,
      available: !category.available,
    };
    const message = fill(
      o.available
        ? t.live.categoryMarkedAvailable
        : t.live.categoryMarkedSoldOut,
      { name: category.name },
    );
    apply([o], message, [{ ...o, available: category.available }]);
  };

  const toggleFood = (category: Category, food: Food) => {
    // A dish in a sold-out category: reopen the category with only this dish back on sale
    if (!category.available) {
      const others = (category.foods ?? []).filter(
        (f) => f.id !== food.id && f.available,
      );
      apply(
        [
          ...others.map(
            (f): Override => ({ kind: "food", id: f.id, available: false }),
          ),
          ...(food.available
            ? []
            : [{ kind: "food", id: food.id, available: true } as Override]),
          { kind: "category", id: category.id, available: true },
        ],
        fill(t.live.markedAvailable, { name: food.name }),
        [
          ...others.map(
            (f): Override => ({ kind: "food", id: f.id, available: true }),
          ),
          ...(food.available
            ? []
            : [{ kind: "food", id: food.id, available: false } as Override]),
          { kind: "category", id: category.id, available: false },
        ],
      );
      return;
    }
    // One dish: the tile itself shows the change and a second tap takes it back, no toast.
    // The toast with "Annulla" stays for the changes a tap can't undo (a category, several dishes).
    apply([{ kind: "food", id: food.id, available: !food.available }]);
  };

  const sections = useMemo(
    () =>
      view
        .filter(
          (c) =>
            categoryId === "all" ||
            categoryId === "soldout" ||
            c.id === categoryId,
        )
        .map((c) => ({
          category: c,
          foods: (c.foods ?? []).filter(
            (f) =>
              categoryId !== "soldout" || !f.available || !c.available,
          ),
        }))
        .filter(
          (s) => s.foods.length > 0 || categoryId === s.category.id,
        ),
    [view, categoryId],
  );

  const soldOut = view.reduce(
    (n, c) =>
      n + (c.foods ?? []).filter((f) => !f.available || !c.available).length,
    0,
  );
  const totalFoods = view.reduce((n, c) => n + (c.foods?.length ?? 0), 0);

  return (
    <section
      aria-labelledby="soldout-title"
      className={cn(
        "flex flex-col rounded-lg border border-border bg-card",
        className,
      )}
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border px-4 py-4 sm:px-5">
        <div className="mr-auto">
          <h2 id="soldout-title" className="flex items-center gap-2.5 text-xl">
            {t.live.soldOutTitle}
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold tabular",
                soldOut > 0
                  ? "bg-danger-soft text-danger"
                  : "bg-success-soft text-success",
              )}
            >
              {soldOut > 0
                ? fill(t.live.soldOutCount, { n: soldOut })
                : t.live.soldOutNone}
            </span>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground max-sm:hidden">
            {t.live.soldOutHint}
          </p>
        </div>
      </header>

      {totalFoods === 0 ? (
        <EmptyMenu />
      ) : (
        <>
          <div
            className="flex gap-1.5 overflow-x-auto border-b border-border px-4 py-3 sm:px-5"
            role="tablist"
          >
            <Chip
              active={categoryId === "all"}
              onClick={() => setCategoryId("all")}
            >
              {t.live.allCategories}
            </Chip>
            <Chip
              active={categoryId === "soldout"}
              onClick={() => setCategoryId("soldout")}
              tone="danger"
            >
              <CircleSlashIcon className="size-3.5" />
              {t.live.onlySoldOut}
            </Chip>
            <span aria-hidden className="mx-1 w-px shrink-0 bg-border" />
            {view.map((c) => (
              <Chip
                key={c.id}
                active={categoryId === c.id}
                onClick={() => setCategoryId(c.id)}
                muted={!c.available}
              >
                {c.name}
              </Chip>
            ))}
          </div>

          {/* From lg the board has a fixed height: the dishes scroll, header and chips stay */}
          <div className="grid content-start gap-6 px-4 py-5 sm:px-5 lg:scroll-inset lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
            {sections.length === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {t.live.noDishesMatch}
              </p>
            )}
            {sections.map(({ category, foods }) => (
              <div key={category.id}>
                <div className="mb-2.5 flex items-center gap-3">
                  <h3 className="font-heading text-sm font-bold">
                    {category.name}
                  </h3>
                  {!category.available && (
                    <span className="rounded-full bg-danger-soft px-2 py-0.5 text-2xs font-semibold text-danger">
                      {t.live.categoryIsSoldOut}
                    </span>
                  )}
                  <span aria-hidden className="h-px flex-1 bg-border" />
                  {can.toggleAvailability && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground"
                      onClick={() => toggleCategory(category)}
                    >
                      {category.available
                        ? t.live.categorySoldOut
                        : t.live.categoryAvailable}
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2.5">
                  {foods.map((food) => (
                    <DishTile
                      key={food.id}
                      food={food}
                      categoryAvailable={category.available}
                      disabled={!can.toggleAvailability}
                      onToggle={() => toggleFood(category, food)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function DishTile({
  food,
  categoryAvailable,
  disabled,
  onToggle,
}: {
  food: Food;
  categoryAvailable: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  const fmt = useFormat();
  const soldOut = !food.available || !categoryAvailable;

  return (
    <button
      type="button"
      aria-pressed={soldOut}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "group relative flex min-h-[5.75rem] flex-col justify-between rounded-md border p-3 text-left transition-[background-color,border-color,transform,box-shadow] duration-150 ease-out",
        "disabled:cursor-not-allowed",
        soldOut
          ? "border-danger/35 bg-danger-soft"
          : "border-border bg-background hover:border-foreground/40",
      )}
    >
      <span
        className={cn(
          "line-clamp-2 font-heading text-sm leading-snug font-semibold",
          soldOut &&
            "text-foreground/70 line-through decoration-danger/70 decoration-2",
        )}
      >
        {food.name}
      </span>
      <span className="mt-2 flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground tabular">
          {fmt.money(food.price)}
        </span>
        {soldOut && (
          <span className="flex items-center gap-1 font-semibold text-danger">
            <CircleSlashIcon className="size-3.5" />
            {t.live.soldOut}
          </span>
        )}
      </span>
    </button>
  );
}

function Chip({
  active,
  onClick,
  children,
  tone,
  muted,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  tone?: "danger";
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors pointer-coarse:h-10",
        active
          ? tone === "danger"
            ? "bg-danger text-white dark:text-ink"
            : "bg-foreground text-background"
          : "bg-panel text-muted-foreground hover:text-foreground",
        muted && !active && "line-through decoration-danger/60",
      )}
    >
      {children}
    </button>
  );
}

function EmptyMenu() {
  const { t } = useI18n();
  const { can } = useSagra();
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-md bg-yellow-soft">
        <UtensilsCrossedIcon className="size-5" />
      </span>
      <p className="font-heading text-lg font-bold">{t.live.noDishes}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {t.live.noDishesHint}
      </p>
      {can.edit && (
        <Button asChild variant="outline" className="mt-5">
          <Link href="/manage/menu">{t.nav.menu}</Link>
        </Button>
      )}
    </div>
  );
}
