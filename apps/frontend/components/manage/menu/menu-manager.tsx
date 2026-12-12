"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  ChevronRightIcon,
  CircleSlashIcon,
  GripVerticalIcon,
  PlusIcon,
  UtensilsCrossedIcon,
} from "lucide-react";
import { toast } from "sonner";
import { deleteCategory, reorderCategories, updateFood } from "@/actions/menu";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { DetailPlaceholder } from "@/components/common/detail-card";
import {
  ListDetail,
  ListEmpty,
  ListPanel,
} from "@/components/common/list-detail";
import { PageBody, PageHeader } from "@/components/common/page-header";
import { ReorderList, RowActions } from "@/components/common/row-actions";
import { SegmentedTabs } from "@/components/common/segmented-tabs";
import { useFormat, useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { Category, Food, Ingredient, Printer, Station } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CategoryEditor } from "./category-editor";
import { DishEditor } from "./dish-editor";
import { IngredientsView } from "./ingredients-view";

export function MenuManager({
  view,
  selectedCategory,
  selectedFood,
  selectedIngredient,
  categories,
  ingredients,
  stations,
  printers,
}: {
  view: "dishes" | "ingredients";
  selectedCategory: string | null;
  selectedFood: string | null;
  selectedIngredient: string | null;
  categories: Category[];
  ingredients: Ingredient[];
  stations: Station[];
  printers: Printer[];
}) {
  const { t } = useI18n();
  const foodCount = categories.reduce((n, c) => n + (c.foods?.length ?? 0), 0);

  return (
    <PageBody>
      <PageHeader
        title={t.menu.title}
        description={t.menu.subtitle}
        actions={
          <SegmentedTabs
            label={t.menu.title}
            active={view}
            items={[
              {
                id: "dishes",
                label: t.menu.tabDishes,
                href: "/manage/menu",
                count: foodCount,
              },
              {
                id: "ingredients",
                label: t.menu.tabIngredients,
                href: "/manage/menu?view=ingredients",
                count: ingredients.length,
              },
            ]}
          />
        }
      />
      <div className="mt-6">
        {view === "ingredients" ? (
          <IngredientsView
            ingredients={ingredients}
            categories={categories}
            selected={selectedIngredient}
          />
        ) : (
          <DishesView
            categories={categories}
            ingredients={ingredients}
            stations={stations}
            printers={printers}
            selectedCategory={selectedCategory}
            selectedFood={selectedFood}
          />
        )}
      </div>
    </PageBody>
  );
}

function DishesView({
  categories,
  ingredients,
  stations,
  printers,
  selectedCategory,
  selectedFood,
}: {
  categories: Category[];
  ingredients: Ingredient[];
  stations: Station[];
  printers: Printer[];
  selectedCategory: string | null;
  selectedFood: string | null;
}) {
  const { t } = useI18n();
  const { can } = useSagra();
  const category = categories.find((c) => c.id === selectedCategory) ?? null;
  const food = category?.foods?.find((f) => f.id === selectedFood) ?? null;

  let detail: React.ReactNode;
  if (selectedCategory === "new" && can.create) {
    detail = (
      <CategoryEditor
        key="new"
        category={null}
        stations={stations}
        printers={printers}
        nextPosition={categories.length}
      />
    );
  } else if (category && selectedFood === "new" && can.edit) {
    detail = (
      <DishEditor
        key={`new-${category.id}`}
        food={null}
        categoryId={category.id}
        categories={categories}
        ingredients={ingredients}
        printers={printers}
      />
    );
  } else if (category && food) {
    detail = (
      <DishEditor
        key={food.id}
        food={food}
        categoryId={category.id}
        categories={categories}
        ingredients={ingredients}
        printers={printers}
      />
    );
  } else if (category) {
    detail = (
      <CategoryEditor
        key={category.id}
        category={category}
        stations={stations}
        printers={printers}
        nextPosition={categories.length}
      />
    );
  } else {
    detail = (
      <DetailPlaceholder
        icon={<UtensilsCrossedIcon className="size-5" />}
        title={categories.length ? t.menu.pickCategory : t.menu.newCategory}
        body={categories.length ? t.menu.pickCategoryBody : t.menu.noCategories}
        action={
          can.edit && !categories.length ? (
            <Button asChild>
              <Link href="/manage/menu?cat=new" scroll={false}>
                <PlusIcon />
                {t.menu.newCategory}
              </Link>
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <ListDetail
      hasSelection={!!selectedCategory}
      backHref={
        selectedFood && category
          ? `/manage/menu?open=${category.id}`
          : "/manage/menu"
      }
      listWidth="lg:w-[23rem]"
      list={
        <CategoryTree
          categories={categories}
          selectedCategory={selectedCategory}
          selectedFood={selectedFood}
        />
      }
      detail={detail}
    />
  );
}

/** From lg the editor sits beside the list; below it replaces the list. */
const isWide = () => window.matchMedia("(min-width: 64rem)").matches;

/** Mouse and pen start a drag after 6px; fingers go through the TouchSensor (long press) so lists still scroll. */
class FinePointerSensor extends PointerSensor {
  static activators = [
    {
      eventName: "onPointerDown" as const,
      handler: ({ nativeEvent }: React.PointerEvent) =>
        nativeEvent.isPrimary &&
        nativeEvent.button === 0 &&
        nativeEvent.pointerType !== "touch",
    },
  ];
}

/** A dish is dragged onto another category's header to move it there. */
type DragData =
  | { type: "food"; food: Food; from: string }
  | { type: "cat-drop"; id: string };

/** The full PUT a dish needs to change category: everything else as it is, ingredients included. */
function movePayload(food: Food, categoryId: string) {
  return {
    name: food.name,
    description: food.description ?? "",
    price: Number(food.price),
    categoryId,
    printerId: food.printerId ?? null,
    available: food.available,
    separateTicket: food.separateTicket ?? false,
    ingredients: (food.ingredients ?? []).map((i) => ({ id: i.id })),
  };
}

function CategoryTree({
  categories,
  selectedCategory,
  selectedFood,
}: {
  categories: Category[];
  selectedCategory: string | null;
  selectedFood: string | null;
}) {
  const { t } = useI18n();
  const { can } = useSagra();
  const router = useRouter();
  // Optimistic: a new order shows at once and falls back to the server's if saving fails
  const [order, setOrder] = useOptimistic(categories);
  const [, start] = useTransition();
  // The category opens on click, before the server answers, so the animation starts at once
  const [opening, setOpening] = useState<{
    id: string;
    from: string | null;
  } | null>(null);
  const openId =
    opening && opening.from === selectedCategory
      ? opening.id
      : selectedCategory;
  // Phones: a tap only opens or closes the category in the list; editing is in its actions menu
  const params = useSearchParams();
  const [listOpen, setListOpen] = useState<string | null>(params.get("open"));
  // Desktop: the selected category can be folded away while its editor stays open
  const [folded, setFolded] = useState<{ id: string; at: string | null } | null>(null);
  const foldedId = folded && folded.at === selectedCategory ? folded.id : null;
  // Reorder mode: arrows, saved once at "Done"
  const [reordering, setReordering] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [dragging, setDragging] = useState<Food | null>(null);

  const sensors = useSensors(
    useSensor(FinePointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 6 },
    }),
  );

  const onDragStart = (e: DragStartEvent) => {
    const data = e.active.data.current as DragData | undefined;
    setDragging(data?.type === "food" ? data.food : null);
  };

  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const data = e.active.data.current as DragData | undefined;
    const over = e.over?.data.current as DragData | undefined;
    if (data?.type !== "food" || over?.type !== "cat-drop") return;
    const target = over.id;
    if (target === data.from) return;
    const to = order.find((c) => c.id === target);
    const moved = { ...data.food, categoryId: target };
    const next = order.map((c) =>
      c.id === data.from
        ? { ...c, foods: (c.foods ?? []).filter((f) => f.id !== moved.id) }
        : c.id === target
          ? { ...c, foods: [...(c.foods ?? []), moved] }
          : c,
    );
    start(async () => {
      setOrder(next);
      const r = await updateFood(moved.id, movePayload(data.food, target));
      if (!r.ok) return void toast.error(r.error);
      toast.success(
        fill(t.menu.dishMoved, { dish: moved.name, category: to?.name ?? "" }),
      );
      if (selectedFood === moved.id)
        router.replace(`/manage/menu?cat=${target}&food=${moved.id}`, {
          scroll: false,
        });
    });
  };

  const finishReorder = (next: Category[] | null) => {
    setReordering(false);
    if (!next) return;
    start(async () => {
      setOrder(next);
      const r = await reorderCategories(next.map((c) => c.id));
      if (r.ok) toast.success(t.menu.orderSaved);
      else toast.error(r.error);
    });
  };

  const remove = async (category: Category) => {
    const r = await deleteCategory(category.id);
    if (!r.ok) {
      toast.error(r.error);
      return false;
    }
    toast.success(t.menu.category.deleted);
    if (selectedCategory === category.id)
      router.replace("/manage/menu", { scroll: false });
    return true;
  };

  if (reordering)
    return (
      <ListPanel title={t.menu.categories} count={categories.length}>
        <ReorderList
          items={order}
          name={(c) => c.name}
          onDone={finishReorder}
        />
      </ListPanel>
    );

  return (
    <ListPanel
      title={t.menu.categories}
      count={categories.length}
      addHref={can.create ? "/manage/menu?cat=new" : undefined}
      addLabel={t.menu.newCategory}
    >
      {deleting && (
        <ConfirmDelete
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          name={deleting.name}
          body={deleting.foods?.length ? t.menu.category.deleteBody : undefined}
          onConfirm={() => remove(deleting)}
        />
      )}
      {order.length === 0 ? (
        <ListEmpty>{t.menu.noCategories}</ListEmpty>
      ) : (
        <DndContext
          id="menu-tree"
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setDragging(null)}
        >
          <ul>
            {order.map((c) => (
              <CategoryNode
                key={c.id}
                category={c}
                draggable={can.edit}
                draggingFrom={dragging?.categoryId ?? null}
                expanded={(c.id === openId && c.id !== foldedId) || c.id === listOpen}
                selectedFood={c.id === selectedCategory ? selectedFood : null}
                onOpen={(e) => {
                  if (isWide()) {
                    setListOpen(null);
                    // A click on the open category (its editor showing) folds it, a second opens it
                    // again. With one of its dishes open, the click still goes to the category.
                    if (c.id === openId && c.id !== foldedId && !selectedFood) {
                      e.preventDefault();
                      setFolded({ id: c.id, at: selectedCategory });
                      return;
                    }
                    setFolded(null);
                    setOpening({ id: c.id, from: selectedCategory });
                    return;
                  }
                  e.preventDefault();
                  setListOpen((id) => (id === c.id ? null : c.id));
                }}
                actions={
                  <RowActions
                    name={c.name}
                    className="mr-1"
                    onEdit={
                      can.edit
                        ? () =>
                            router.push(`/manage/menu?cat=${c.id}`, {
                              scroll: false,
                            })
                        : undefined
                    }
                    onReorder={
                      can.edit && order.length > 1
                        ? () => setReordering(true)
                        : undefined
                    }
                    onDelete={can.delete ? () => setDeleting(c) : undefined}
                  />
                }
              />
            ))}
          </ul>
          {/* On body: the page's entry animation leaves a transform that would offset a fixed overlay */}
          {dragging &&
            createPortal(
              <DragOverlay dropAnimation={null}>
                <div className="flex h-10 cursor-grabbing items-center gap-2 rounded-sm border border-border bg-card px-3 text-sm font-semibold shadow-lifted">
                  <GripVerticalIcon className="size-4 text-muted-foreground" />
                  {dragging.name}
                </div>
              </DragOverlay>,
              document.body,
            )}
        </DndContext>
      )}
    </ListPanel>
  );
}

function CategoryNode({
  category,
  expanded,
  selectedFood,
  draggable,
  draggingFrom,
  onOpen,
  actions,
}: {
  category: Category;
  expanded: boolean;
  selectedFood: string | null;
  draggable: boolean;
  /** Category of the dish being dragged, if any: every other header becomes a drop target. */
  draggingFrom: string | null;
  onOpen: (e: React.MouseEvent) => void;
  actions: React.ReactNode;
}) {
  const { t } = useI18n();
  const { can } = useSagra();
  const foods = category.foods ?? [];
  const soldOut = foods.filter((f) => !f.available).length;
  const headActive = expanded && !selectedFood;
  const { setNodeRef, isOver } = useDroppable({
    id: `drop-${category.id}`,
    data: { type: "cat-drop", id: category.id } satisfies DragData,
    disabled: !draggable,
  });
  const target = draggingFrom !== null && draggingFrom !== category.id;
  const over = target && isOver;

  return (
    <li className="border-b border-border last:border-b-0">
      <div
        ref={setNodeRef}
        className={cn(
          "flex items-center transition-colors",
          over
            ? "bg-yellow text-ink"
            : target
              ? "bg-yellow-soft/60"
              : headActive
                ? "bg-yellow-soft"
                : expanded
                  ? ""
                  : "hover:bg-panel",
        )}
      >
        <Link
          href={`/manage/menu?cat=${category.id}`}
          scroll={false}
          onClick={onOpen}
          aria-current={headActive ? "true" : undefined}
          aria-expanded={expanded}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 py-2 pr-2 pl-4 text-sm"
        >
          <ChevronRightIcon
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
              expanded && "rotate-90",
            )}
          />
          <span
            className={cn(
              "min-w-0 flex-1 truncate",
              expanded && "font-semibold",
              !category.available &&
                "text-muted-foreground line-through decoration-danger/60",
            )}
          >
            {category.name}
          </span>
          {over ? (
            <span className="text-xs font-semibold">{t.menu.dropHere}</span>
          ) : (
            <>
              {soldOut > 0 && (
                <span className="flex items-center gap-1 text-xs text-danger tabular">
                  <CircleSlashIcon className="size-3" />
                  {soldOut}
                </span>
              )}
              <span className="text-xs text-muted-foreground tabular">
                {foods.length}
              </span>
            </>
          )}
        </Link>
        {!over && actions}
      </div>

      {/* Opens and closes by animating the row height (0fr ↔ 1fr); closed content is inert */}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-250 ease-out motion-reduce:transition-none",
          expanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0",
        )}
        inert={!expanded}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="mb-2 ml-[1.85rem] grid gap-1 border-l border-border pt-1 pr-3 pb-1.5 pl-2.5">
            {foods.length === 0 && (
              <li className="px-3 py-2 text-xs text-muted-foreground">
                {t.menu.noDishes}
              </li>
            )}
            {foods.map((f) => (
              <DishRow
                key={f.id}
                food={f}
                categoryId={category.id}
                selected={selectedFood === f.id}
                draggable={draggable}
              />
            ))}
            {can.edit && (
              <li>
                <Link
                  href={`/manage/menu?cat=${category.id}&food=new`}
                  scroll={false}
                  className={cn(
                    "flex min-h-10 items-center gap-2 rounded-sm px-3 text-sm font-semibold text-muted-foreground hover:bg-panel hover:text-foreground",
                    selectedFood === "new" && "bg-yellow-soft text-foreground",
                  )}
                >
                  <PlusIcon className="size-4" />
                  {t.menu.newDish}
                </Link>
              </li>
            )}
          </ul>
        </div>
      </div>
      <span className="sr-only">
        {fill(t.menu.category.dishCount, { n: foods.length })}
      </span>
    </li>
  );
}

function DishRow({
  food,
  categoryId,
  selected,
  draggable,
}: {
  food: Food;
  categoryId: string;
  selected: boolean;
  draggable: boolean;
}) {
  const { t } = useI18n();
  const fmt = useFormat();
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: `food-${food.id}`,
    data: {
      type: "food",
      food: { ...food, categoryId },
      from: categoryId,
    } satisfies DragData,
    disabled: !draggable,
  });
  return (
    <li
      ref={setNodeRef}
      className={cn("rounded-sm", isDragging && "opacity-40")}
    >
      {/*
        The whole card is the drag handle: a click still opens the dish (the drag starts after
        6px with a mouse, after a long press on touch screens). On hover it lifts a little.
      */}
      <Link
        href={`/manage/menu?cat=${categoryId}&food=${food.id}`}
        scroll={false}
        draggable={false}
        aria-current={selected ? "true" : undefined}
        {...(draggable ? listeners : {})}
        className={cn(
          "group/dish flex min-h-10 min-w-0 items-center gap-3 rounded-sm border border-transparent px-3 py-1.5 text-sm",
          "transition-[background-color,box-shadow,transform,border-color] duration-150 ease-out motion-reduce:transition-none",
          selected ? "bg-yellow-soft font-semibold" : "hover:bg-panel",
          draggable &&
            "cursor-grab select-none hover:-translate-y-px hover:border-border hover:bg-card hover:shadow-[0_2px_6px_-1px_rgb(0_0_0/0.12)] dark:hover:shadow-[0_2px_8px_-1px_rgb(0_0_0/0.5)] active:cursor-grabbing motion-reduce:hover:translate-y-0 [-webkit-touch-callout:none]",
        )}
      >
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            !food.available && "text-muted-foreground",
          )}
        >
          {food.name}
        </span>
        {!food.available && (
          <span className="text-2xs font-semibold text-danger">
            {t.menu.soldOut}
          </span>
        )}
        <span className="text-xs text-muted-foreground tabular">
          {fmt.money(food.price)}
        </span>
        {draggable && (
          <GripVerticalIcon
            aria-hidden
            className="-mr-1.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/dish:opacity-100 pointer-coarse:opacity-60"
          />
        )}
      </Link>
    </li>
  );
}
