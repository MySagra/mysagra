"use client";

import { useState } from "react";
import { updateSettings } from "@/actions/settings";
import { OrderingPicker, orderingInvalid } from "@/components/manage/settings/setting-controls";
import { ReadOnlyNote } from "@/components/common/read-only-note";
import { useSagra } from "@/components/shell/sagra-context";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";

export function HoursView() {
  const { t } = useI18n();
  const { settings, sagraName, can } = useSagra();
  const { pending, run } = useAction();
  const h = t.customerApp.hours;
  const initial = settings.ordering;
  const [form, setForm] = useState(initial);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const sameTime = orderingInvalid(form);

  const save = () => {
    if (sameTime) return;
    run(() => updateSettings({ sagra: { name: sagraName }, settings: { ...settings, ordering: form } }), h.saved);
  };

  return (
    <section className="max-w-3xl rounded-lg border border-border bg-card">
      <header className="border-b border-border px-5 py-4 sm:px-6">
        <h2 className="text-xl">{h.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{h.hint}</p>
      </header>
      <div className="grid gap-6 px-5 py-6 sm:px-6">
        {!can.admin && <ReadOnlyNote />}
        <OrderingPicker value={form} onChange={setForm} disabled={!can.admin} />
      </div>
      {can.admin && (
        <footer className="flex items-center gap-3 border-t border-border px-5 py-4 sm:px-6">
          <Button onClick={save} disabled={pending || !dirty || sameTime}>
            {pending ? t.common.saving : t.common.save}
          </Button>
          <Button variant="ghost" disabled={!dirty} onClick={() => setForm(initial)}>
              {t.common.discard}
            </Button>
        </footer>
      )}
    </section>
  );
}
