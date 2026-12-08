"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { ListOrderedIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { deleteOrderInstruction, reorderOrderInstructions, saveOrderInstruction } from "@/actions/customer-app";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { plainText, RichText, RichTextEditor, type RichTextEditorHandle } from "@/components/common/rich-text";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { ReorderList, RowActions } from "@/components/common/row-actions";
import { useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { OrderInstruction } from "@/lib/types";
import { cn } from "@/lib/utils";

export function InstructionsView({ instructions }: { instructions: OrderInstruction[] }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const i = t.customerApp.instructions;
  const [order, setOrder] = useOptimistic(instructions);
  const [, start] = useTransition();
  const { pending, run } = useAction();
  const [draft, setDraft] = useState("");
  const draftBox = useRef<RichTextEditorHandle>(null);

  // Reorder mode: arrows, saved once at "Done"
  const [reordering, setReordering] = useState(false);

  const finishReorder = (next: OrderInstruction[] | null) => {
    setReordering(false);
    if (!next) return;
    start(async () => {
      setOrder(next);
      const r = await reorderOrderInstructions(next.map((x) => ({ id: x.id, text: x.text })));
      if (r.ok) toast.success(t.customerApp.banner.reordered);
      else toast.error(r.error);
    });
  };

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    run(() => saveOrderInstruction(null, { text, position: order.length }), i.created, () => draftBox.current?.clear());
  };

  return (
    <section className="max-w-3xl rounded-lg border border-border bg-card">
      <header className="border-b border-border px-5 py-4 sm:px-6">
        <h2 className="text-xl">{i.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{i.hint}</p>
      </header>
      {reordering ? (
        <ReorderList items={order} name={(x) => plainText(x.text)} onDone={finishReorder} />
      ) : (
      <div className="grid gap-4 px-3 py-4 sm:px-4">
        {!can.edit && <ReadOnlyNote />}
        {/* Empty or not, the steps area keeps one height: adding the first step doesn't shrink the card */}
        {order.length === 0 ? (
          <div className="flex min-h-44 flex-col items-center justify-center px-6 py-6 text-center">
            <span className="mb-3 grid size-11 place-items-center rounded-md bg-yellow-soft">
              <ListOrderedIcon className="size-5" />
            </span>
            <p className="max-w-sm text-sm text-muted-foreground">{i.none}</p>
          </div>
        ) : (
          <ul className="grid min-h-44 content-start gap-1.5">
            {order.map((item, index) => (
              <li key={item.id}>
                <InstructionRow item={item} index={index} onReorder={order.length > 1 ? () => setReordering(true) : undefined} />
              </li>
            ))}
          </ul>
        )}
        {can.edit && (
          <form
            className="flex items-start gap-2 px-1 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <span className="mt-11 grid size-6 shrink-0 place-items-center rounded-full bg-panel text-xs font-bold tabular pointer-coarse:mt-13">{order.length + 1}</span>
            <RichTextEditor
              ref={draftBox}
              value={draft}
              onChange={setDraft}
              onSubmit={add}
              placeholder={i.placeholder}
              aria-label={i.add}
              className="flex-1"
            />
            {/* Phones: a round + so the text gets the width */}
            <Button type="submit" disabled={pending || !draft.trim()} aria-label={i.add} className="mt-9 max-sm:size-10 max-sm:px-0 pointer-coarse:mt-11 pointer-coarse:max-sm:size-11">
              <PlusIcon />
              <span className="max-sm:sr-only">{i.add}</span>
            </Button>
          </form>
        )}
      </div>
      )}
    </section>
  );
}

function InstructionRow({ item, index, onReorder }: { item: OrderInstruction; index: number; onReorder?: () => void }) {
  const { t } = useI18n();
  const { can } = useSagra();
  const i = t.customerApp.instructions;
  const { pending, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [deleting, setDeleting] = useState(false);
  const plain = plainText(item.text);
  const name = `«${plain.slice(0, 40)}${plain.length > 40 ? "…" : ""}»`;

  const edit = () => {
    setText(item.text);
    setEditing(true);
  };
  const save = () => {
    const next = text.trim();
    if (!next) return;
    if (next === item.text) return setEditing(false);
    run(() => saveOrderInstruction(item.id, { text: next, position: item.position }), i.saved, () => setEditing(false));
  };

  return (
    <div className="flex items-start gap-2 rounded-md border border-border bg-background p-2 pl-3">
      {deleting && <ConfirmDelete open onOpenChange={setDeleting} name={name} onConfirm={() => run(() => deleteOrderInstruction(item.id), i.deleted)} />}
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full bg-yellow text-xs font-bold text-ink tabular", editing ? "mt-11 pointer-coarse:mt-13" : "mt-1.5")}>
        {index + 1}
      </span>
      {editing ? (
        <div className="grid min-w-0 flex-1 gap-2">
          <RichTextEditor
            value={text}
            onChange={setText}
            onSubmit={save}
            onCancel={() => setEditing(false)}
            autoFocus
            aria-label={fill(i.step, { n: index + 1 })}
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <p className="mr-auto text-xs text-muted-foreground max-sm:hidden">{i.editHint}</p>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              {t.common.cancel}
            </Button>
            <Button size="sm" disabled={pending || !text.trim()} onClick={save}>
              {t.common.save}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {can.edit ? (
            // The text itself opens the editor, as "Modifica" in the menu does
            <button
              type="button"
              onClick={edit}
              className="min-h-9 min-w-0 flex-1 rounded-sm px-1 py-1.5 text-left text-sm leading-relaxed hover:bg-panel/60 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <RichText text={item.text} />
            </button>
          ) : (
            <RichText text={item.text} className="min-w-0 flex-1 px-1 py-1.5 text-sm leading-relaxed" />
          )}
          {can.edit && <RowActions name={name} onEdit={edit} onReorder={onReorder} onDelete={can.delete ? () => setDeleting(true) : undefined} />}
        </>
      )}
    </div>
  );
}
