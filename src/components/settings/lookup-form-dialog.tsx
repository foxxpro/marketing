"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  LookupType,
  LookupValue,
} from "@/domain/settings/entities/lookup-value";
import {
  createLookupAction,
  updateLookupAction,
} from "@/actions/marketing-packages/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const formSchema = z.object({
  lookupType: z.enum([
    "asset_category",
    "unit",
    "status",
    "company_category",
    "campaign_type",
    "payment_method",
    "contract_type",
  ]),
  domain: z.string(),
  code: z.string().min(1),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  sortOrder: z.number().int().min(0),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

export function LookupFormDialog({
  open,
  value,
  defaultType,
  onClose,
}: {
  open: boolean;
  value: LookupValue | null;
  defaultType: LookupType;
  onClose: () => void;
}) {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");

  const empty: FormValues = {
    lookupType: defaultType,
    domain: "",
    code: "",
    nameAr: "",
    nameEn: "",
    sortOrder: 0,
    isActive: true,
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: empty,
  });

  useEffect(() => {
    if (open) {
      form.reset(
        value
          ? {
              lookupType: value.lookupType,
              domain: value.domain ?? "",
              code: value.code,
              nameAr: value.nameAr,
              nameEn: value.nameEn,
              sortOrder: value.sortOrder,
              isActive: value.isActive,
            }
          : { ...empty, lookupType: defaultType }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, value, defaultType]);

  async function onSubmit(values: FormValues) {
    const payload = { ...values, domain: values.domain || null };
    try {
      if (value) {
        await updateLookupAction(value.id, payload);
      } else {
        await createLookupAction(payload);
      }
      toast.success(tCommon("saved"));
      onClose();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {value ? t("editValue") : t("newValue")}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("code")}</FormLabel>
                    <FormControl>
                      <Input {...field} dir="ltr" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="domain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("domain")}</FormLabel>
                    <FormControl>
                      <Input {...field} dir="ltr" placeholder="—" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="nameEn"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("nameEn")}</FormLabel>
                  <FormControl>
                    <Input {...field} dir="ltr" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nameAr"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("nameAr")}</FormLabel>
                  <FormControl>
                    <Input {...field} dir="rtl" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="sortOrder"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("sortOrder")}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      value={field.value}
                      onChange={(e) =>
                        field.onChange(
                          Number.isNaN(e.target.valueAsNumber)
                            ? 0
                            : e.target.valueAsNumber
                        )
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                  <FormLabel>{t("active")}</FormLabel>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? tCommon("saving")
                  : tCommon("save")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
