"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import { PackageTemplate } from "@/domain/marketing-packages/entities/package-template";
import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { BranchRecord } from "@/infrastructure/marketing-packages/repositories/in-memory/store";
import { calculatePackageTotals } from "@/domain/marketing-packages/services/pricing-calculator";
import { formatMoney, formatPercent, localizedName } from "@/lib/format";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { TemplateFormDialog } from "./template-form-dialog";
import { ItemsTable } from "./items-table";

export function TemplateEditor({
  template,
  assets,
  branches,
  lookups,
}: {
  template: PackageTemplate;
  assets: MasterAsset[];
  branches: BranchRecord[];
  lookups: LookupValue[];
}) {
  const t = useTranslations("templates");
  const tItems = useTranslations("items");
  const tStatus = useTranslations("status");
  const locale = useLocale();
  const [editingInfo, setEditingInfo] = useState(false);

  const totals = calculatePackageTotals(template.items);
  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;

  const summary: { label: string; value: string; accent?: boolean }[] = [
    { label: tItems("totalCost"), value: formatMoney(totals.totalCost, locale) },
    {
      label: tItems("totalRevenue"),
      value: formatMoney(totals.totalRevenue, locale),
    },
    { label: tItems("vatAmount"), value: formatMoney(totals.vatAmount, locale) },
    {
      label: tItems("grandTotal"),
      value: formatMoney(totals.grandTotal, locale),
      accent: true,
    },
    { label: tItems("profit"), value: formatMoney(totals.profit, locale) },
    {
      label: tItems("profitMargin"),
      value: formatPercent(totals.profitMargin, locale),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/marketing-packages" aria-label={t("title")}>
              <BackIcon className="size-5" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold">
                {localizedName(template, locale)}
              </h1>
              <Badge
                variant={
                  template.status === "active"
                    ? "default"
                    : template.status === "draft"
                      ? "secondary"
                      : "outline"
                }
              >
                {tStatus(template.status)}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground font-mono">
              {template.code}
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => setEditingInfo(true)}>
          <Pencil className="size-4" />
          {t("editTemplate")}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("financialSummary")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {summary.map((entry) => (
              <div key={entry.label} className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  {entry.label}
                </span>
                <span
                  className={
                    entry.accent
                      ? "text-lg font-semibold text-primary"
                      : "text-lg font-semibold"
                  }
                >
                  {entry.value}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Separator />

      <ItemsTable
        template={template}
        assets={assets}
        branches={branches}
        lookups={lookups}
      />

      <TemplateFormDialog
        open={editingInfo}
        template={template}
        onClose={() => setEditingInfo(false)}
      />
    </div>
  );
}
