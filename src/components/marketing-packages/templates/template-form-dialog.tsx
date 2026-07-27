"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { PackageTemplate } from "@/domain/marketing-packages/entities/package-template";
import {
  createPackageTemplateAction,
  updatePackageTemplateInfoAction,
} from "@/actions/marketing-packages/package-templates";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const formSchema = z.object({
  code: z.string().min(1),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  descriptionAr: z.string(),
  descriptionEn: z.string(),
  basePrice: z.number().min(0),
  vatPercent: z.number().min(0).max(100),
  status: z.enum(["draft", "active", "archived"]),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY: FormValues = {
  code: "",
  nameAr: "",
  nameEn: "",
  descriptionAr: "",
  descriptionEn: "",
  basePrice: 0,
  vatPercent: 15,
  status: "draft",
};

function NumberInput({
  value,
  onChange,
  ...props
}: {
  value: number;
  onChange: (value: number) => void;
} & Omit<React.ComponentProps<typeof Input>, "value" | "onChange">) {
  return (
    <Input
      type="number"
      step="any"
      min="0"
      value={value}
      onChange={(e) =>
        onChange(
          Number.isNaN(e.target.valueAsNumber) ? 0 : e.target.valueAsNumber
        )
      }
      {...props}
    />
  );
}

export function TemplateFormDialog({
  open,
  template,
  onClose,
  onCreated,
}: {
  open: boolean;
  template?: PackageTemplate | null;
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const t = useTranslations("templates");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("status");
  const locale = useLocale();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (open) {
      form.reset(
        template
          ? {
              code: template.code,
              nameAr: template.nameAr,
              nameEn: template.nameEn,
              descriptionAr: template.descriptionAr ?? "",
              descriptionEn: template.descriptionEn ?? "",
              basePrice: template.basePrice,
              vatPercent: template.vatPercent,
              status: template.status,
            }
          : EMPTY
      );
    }
  }, [open, template, form]);

  const basePrice = form.watch("basePrice");
  const vatPercent = form.watch("vatPercent");
  const priceAfterVat = basePrice * (1 + vatPercent / 100);

  async function onSubmit(values: FormValues) {
    try {
      const payload = {
        ...values,
        descriptionAr: values.descriptionAr || null,
        descriptionEn: values.descriptionEn || null,
      };
      if (template) {
        await updatePackageTemplateInfoAction(template.id, payload);
      } else {
        const created = await createPackageTemplateAction(payload);
        onCreated?.(created.id);
      }
      toast.success(tCommon("saved"));
      onClose();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {template ? t("editTemplate") : t("newTemplate")}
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
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tCommon("status")}</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(["draft", "active", "archived"] as const).map((s) => (
                          <SelectItem key={s} value={s}>
                            {tStatus(s)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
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
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="descriptionAr"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("descriptionAr")}</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} dir="rtl" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="descriptionEn"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("descriptionEn")}</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} dir="ltr" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-3 gap-4 items-end">
              <FormField
                control={form.control}
                name="basePrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("basePrice")}</FormLabel>
                    <FormControl>
                      <NumberInput
                        value={field.value}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="vatPercent"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("vatPercent")}</FormLabel>
                    <FormControl>
                      <NumberInput
                        value={field.value}
                        onChange={field.onChange}
                        max="100"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="text-sm text-muted-foreground pb-2">
                {t("priceAfterVat")}:{" "}
                <span className="font-medium text-foreground">
                  {formatMoney(priceAfterVat, locale)}
                </span>
              </div>
            </div>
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
