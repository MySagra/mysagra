"use client";

import { useEffect } from "react";
import { useForm, useWatch, FormProvider } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { z } from "zod";
import { DiscountType } from "@/lib/api-types";
import { DiscountCampaign } from "@/lib/api-schemas";
import { createDiscountCampaign, updateDiscountCampaign } from "@/actions/discounts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { FormField, FormItem, FormControl, FormMessage } from "@/components/ui/form";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { InfoIcon, XIcon } from "lucide-react";
import { DISCOUNT_CODES_MAX_BATCH } from "@mysagra/schemas";
import { toast } from "sonner";
import { useLocale } from "@/contexts/locale-context";
import { useCurrencySymbol } from "@/contexts/sagra-settings-context";
import { useTimezone } from "@/contexts/timezone-context";
import { WhenPicker } from "@/components/dashboard/customer-app/when-picker";
import { fromZonedInput, toZonedInput } from "@/components/dashboard/customer-app/customer-app-utils";

const TYPES: DiscountType[] = ["PERCENT", "FIXED"];

type CampaignFormValues = {
  name: string;
  description: string;
  type: DiscountType;
  // kept as typed text, parsed on submit
  value: string;
  codesQuantity: string;
  // "YYYY-MM-DDTHH:mm" in the sagra time zone, "" for no limit
  validFrom: string;
  validTo: string;
  active: boolean;
};

const EMPTY_VALUES: CampaignFormValues = {
  name: "",
  description: "",
  type: "PERCENT",
  value: "",
  codesQuantity: "50",
  validFrom: "",
  validTo: "",
  active: true,
};

const parseDecimal = (value: string) => Number(value.trim().replace(",", "."));

interface CampaignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaign: DiscountCampaign | null;
  onSaved: (campaign: DiscountCampaign) => void;
}

export function CampaignDialog({ open, onOpenChange, campaign, onSaved }: CampaignDialogProps) {
  const { t } = useLocale();
  const currencySymbol = useCurrencySymbol();
  const timezone = useTimezone();
  const isEditing = !!campaign;

  const campaignSchema = z
    .object({
      name: z.string().trim().min(1, t.discounts.nameRequired).max(100),
      description: z.string().max(250),
      type: z.enum(["FIXED", "PERCENT"]),
      value: z.string(),
      codesQuantity: z.string(),
      validFrom: z.string(),
      validTo: z.string(),
      active: z.boolean(),
    })
    .superRefine((data, ctx) => {
      // type, value and quantity are sent only on creation
      if (!isEditing) {
        const value = parseDecimal(data.value);
        if (!(value > 0)) {
          ctx.addIssue({ code: "custom", message: t.discounts.valueRequired, path: ["value"] });
        } else if (data.type === "PERCENT" && value > 100) {
          ctx.addIssue({ code: "custom", message: t.discounts.valuePercentMax, path: ["value"] });
        }

        const quantity = Number(data.codesQuantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > DISCOUNT_CODES_MAX_BATCH) {
          ctx.addIssue({
            code: "custom",
            message: t.discounts.quantityRange.replace("{max}", String(DISCOUNT_CODES_MAX_BATCH)),
            path: ["codesQuantity"],
          });
        }
      }
      // same format and time zone: comparable as strings
      if (data.validFrom && data.validTo && data.validFrom >= data.validTo) {
        ctx.addIssue({ code: "custom", message: t.discounts.datesOrderError, path: ["validTo"] });
      }
    });

  const form = useForm<CampaignFormValues>({
    resolver: standardSchemaResolver(campaignSchema),
    defaultValues: EMPTY_VALUES,
  });

  useEffect(() => {
    if (open) {
      form.reset(campaign
        ? {
            name: campaign.name,
            description: campaign.description ?? "",
            type: campaign.type,
            value: String(campaign.value),
            codesQuantity: String(campaign.codesCount),
            validFrom: campaign.validFrom ? toZonedInput(campaign.validFrom, timezone) : "",
            validTo: campaign.validTo ? toZonedInput(campaign.validTo, timezone) : "",
            active: campaign.active,
          }
        : EMPTY_VALUES);
    }
  }, [campaign, open, form, timezone]);

  const toIso = (local: string) => (local ? fromZonedInput(local, timezone).toISOString() : null);

  async function onSubmit(values: CampaignFormValues) {
    const data = {
      name: values.name.trim(),
      description: values.description.trim() || null,
      validFrom: toIso(values.validFrom),
      validTo: toIso(values.validTo),
      active: values.active,
    };

    const result = isEditing && campaign
      ? await updateDiscountCampaign(campaign.id, data)
      : await createDiscountCampaign({
          ...data,
          type: values.type,
          value: parseDecimal(values.value),
          codesQuantity: Number(values.codesQuantity),
        });

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(isEditing
      ? t.discounts.toastUpdated
      : t.discounts.toastCreated.replace("{count}", String(result.data.codesCount)));
    onSaved(result.data);
    onOpenChange(false);
  }

  const typeOptions: Record<DiscountType, { label: string; hint: string; symbol: string }> = {
    PERCENT: { label: t.discounts.typePercent, hint: t.discounts.typePercentHint, symbol: "%" },
    FIXED: { label: t.discounts.typeFixed, hint: t.discounts.typeFixedHint, symbol: currencySymbol },
  };
  const selectedType = useWatch({ control: form.control, name: "type" });

  const dateFields = [
    { name: "validFrom", label: t.discounts.validFromLabel, placeholder: t.discounts.validFromPlaceholder, defaultTime: "00:00" },
    { name: "validTo", label: t.discounts.validToLabel, placeholder: t.discounts.validToPlaceholder, defaultTime: "23:59" },
  ] as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="text-xl select-none">
            {isEditing ? t.discounts.editTitle : t.discounts.newTitle}
          </DialogTitle>
        </DialogHeader>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <Field>
                        <FieldLabel htmlFor="campaign-name" required>
                          {t.discounts.nameLabel}
                        </FieldLabel>
                        <FormControl>
                          <Input
                            id="campaign-name"
                            autoComplete="off"
                            placeholder={t.discounts.namePlaceholder}
                            autoFocus
                            maxLength={100}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </Field>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <Field>
                        <FieldLabel htmlFor="campaign-description">
                          {t.discounts.descriptionLabel}
                        </FieldLabel>
                        <FormControl>
                          <Textarea
                            id="campaign-description"
                            placeholder={t.discounts.descriptionPlaceholder}
                            maxLength={250}
                            rows={3}
                            className="resize-none"
                            {...field}
                          />
                        </FormControl>
                        <span className="text-right text-xs text-muted-foreground tabular-nums">
                          {field.value.length}/250
                        </span>
                        <FormMessage />
                      </Field>
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <Field>
                      <FieldLabel>{t.discounts.typeLabel}</FieldLabel>
                      <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
                        {TYPES.map((type) => {
                          const selected = field.value === type;
                          return (
                            <button
                              key={type}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              disabled={isEditing}
                              onClick={() => field.onChange(type)}
                              className={cn(
                                "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed",
                                selected ? "border-primary bg-primary/10" : "hover:bg-muted/50 disabled:opacity-50"
                              )}
                            >
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted font-semibold">
                                {typeOptions[type].symbol}
                              </span>
                              <span>
                                <span className="block font-medium">{typeOptions[type].label}</span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                  {typeOptions[type].hint}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </Field>
                  </FormItem>
                )}
              />

              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="value"
                  render={({ field }) => (
                    <FormItem>
                      <Field>
                        <FieldLabel htmlFor="campaign-value" required={!isEditing}>
                          {t.discounts.valueLabel}
                        </FieldLabel>
                        <div className="relative">
                          <FormControl>
                            <Input
                              id="campaign-value"
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              placeholder={selectedType === "PERCENT" ? "20" : "5,00"}
                              disabled={isEditing}
                              className="pr-12 tabular-nums"
                              {...field}
                            />
                          </FormControl>
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                            {typeOptions[selectedType].symbol}
                          </span>
                        </div>
                        <FormMessage />
                      </Field>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="codesQuantity"
                  render={({ field }) => (
                    <FormItem>
                      <Field>
                        <FieldLabel htmlFor="campaign-quantity" required={!isEditing}>
                          {t.discounts.quantityLabel}
                        </FieldLabel>
                        <FormControl>
                          <Input
                            id="campaign-quantity"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={DISCOUNT_CODES_MAX_BATCH}
                            disabled={isEditing}
                            className="tabular-nums"
                            {...field}
                          />
                        </FormControl>
                        <FieldDescription>{t.discounts.quantityHint}</FieldDescription>
                        <FormMessage />
                      </Field>
                    </FormItem>
                  )}
                />
              </div>

              {isEditing && (
                <p className="flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                  <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {t.discounts.immutableHint}
                </p>
              )}

              <Field>
                <FieldLabel>{t.discounts.validityLabel}</FieldLabel>
                <FieldDescription>{t.discounts.validityHint}</FieldDescription>
                <div className="grid gap-4 md:grid-cols-2">
                  {dateFields.map(({ name, label, placeholder, defaultTime }) => (
                    <FormField
                      key={name}
                      control={form.control}
                      name={name}
                      render={({ field, fieldState }) => (
                        <FormItem>
                          <div className="space-y-1.5">
                            <span className="text-xs text-muted-foreground">{label}</span>
                            <div className="flex items-center gap-1">
                              {/* min-w-0 lets the picker shrink and truncate a long date, keeping the clear button inside the dialog */}
                              <div className="min-w-0 flex-1">
                                <WhenPicker
                                  id={`campaign-${name}`}
                                  start={field.value}
                                  defaultStartTime={defaultTime}
                                  placeholder={placeholder}
                                  invalid={!!fieldState.error}
                                  onChange={(start) => field.onChange(start)}
                                />
                              </div>
                              {field.value && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="shrink-0 text-muted-foreground"
                                  aria-label={t.discounts.clearDate}
                                  title={t.discounts.clearDate}
                                  onClick={() => field.onChange("")}
                                >
                                  <XIcon className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            <FormMessage />
                          </div>
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
              </Field>

              <FormField
                control={form.control}
                name="active"
                render={({ field }) => (
                  <FormItem>
                    <label
                      htmlFor="campaign-active"
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <span>
                        <span className="block text-sm font-medium">{t.discounts.activeLabel}</span>
                        <span className="block text-xs text-muted-foreground">{t.discounts.activeHint}</span>
                      </span>
                      <FormControl>
                        <Switch id="campaign-active" checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </label>
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-b-xl px-6">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? t.discounts.saving
                  : isEditing
                    ? t.common.save
                    : t.discounts.create}
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
