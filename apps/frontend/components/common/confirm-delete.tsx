"use client";

import { useState, useTransition } from "react";
import { Trash2Icon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { fill } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";

/** Delete is the one action here that can't be undone, so it asks first. */
export function ConfirmDelete({
  name,
  body,
  onConfirm,
  label,
  iconOnly,
  open: openProp,
  onOpenChange,
}: {
  name: string;
  body?: string;
  onConfirm: () => Promise<boolean>;
  label?: string;
  /** Small ghost trash button, for rows in a list. */
  iconOnly?: boolean;
  /** Controlled from outside (e.g. a row's actions menu): no trigger button is drawn. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const [ownOpen, setOwnOpen] = useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : ownOpen;
  const setOpen = (o: boolean) => (controlled ? onOpenChange?.(o) : setOwnOpen(o));
  const [pending, start] = useTransition();

  return (
    <>
      {controlled ? null : iconOnly ? (
        <Button
          variant="ghost"
          size="icon-sm"
          type="button"
          aria-label={`${label ?? t.common.delete} ${name}`}
          className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
          onClick={() => setOpen(true)}
        >
          <Trash2Icon />
        </Button>
      ) : (
        <Button variant="destructive" type="button" onClick={() => setOpen(true)}>
          <Trash2Icon />
          {label ?? t.common.delete}
        </Button>
      )}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{fill(t.common.confirmDeleteTitle, { name })}</AlertDialogTitle>
            <AlertDialogDescription>{body ?? t.common.confirmDeleteBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              // A variant, not a className: asChild concatenates classes, so bg-yellow would win
              variant="danger"
              onClick={(e) => {
                e.preventDefault();
                start(async () => {
                  if (await onConfirm()) setOpen(false);
                });
              }}
            >
              {pending ? t.common.deleting : t.common.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
