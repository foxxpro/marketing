"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { GitBranch, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  PackageTemplate,
  PackageTemplateItem,
} from "@/domain/marketing-packages/entities/package-template";
import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { BranchRecord } from "@/infrastructure/marketing-packages/repositories/in-memory/store";
import {
  calculateItemFinancials,
  calculatePackageTotals,
} from "@/domain/marketing-packages/services/pricing-calculator";
import {
  removePackageTemplateItemAction,
  updatePackageTemplateItemAction,
} from "@/actions/marketing-packages/package-templates";
import { formatMoney, formatPercent, localizedName } from "@/lib/format";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { AddItemDialog } from "./add-item-dialog";
import { BranchDistributionDrawer } from "./branch-distribution-drawer";

type EditableField =
  | "quantity"
  | "almorshedyCost"
  | "customerPrice"
  | "discount"
  | "vatPercent";

export function ItemsTable({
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
  const t = useTranslations("items");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const [items, setItems] = useState<PackageTemplateItem[]>(template.items);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<PackageTemplateItem | null>(null);
  const [distributing, setDistributing] =
    useState<PackageTemplateItem | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setItems(template.items);
  }, [template.items]);

  const assetById = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets]
  );

  const totals = calculatePackageTotals(items);

  function updateLocal(itemId: string, field: EditableField, value: number) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, [field]: value } : item
      )
    );
  }

  async function persistField(
    itemId: string,
    field: EditableField,
    value: number
  ) {
    try {
      await updatePackageTemplateItemAction(itemId, { [field]: value });
      router.refresh();
    } catch {
      toast.error(tCommon("error"));
      router.refresh();
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    setBusy(true);
    try {
      await removePackageTemplateItemAction(removing.id);
      toast.success(tCommon("saved"));
      router.refresh();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  }

  const numberCell = (item: PackageTemplateItem, field: EditableField) => (
    <TableCell className="min-w-24">
      <Input
        type="number"
        step="any"
        min="0"
        className="h-8 w-24 text-end"
        value={item[field]}
        onChange={(e) => {
          const value = Number.isNaN(e.target.valueAsNumber)
            ? 0
            : e.target.valueAsNumber;
          updateLocal(item.id, field, value);
        }}
        onBlur={(e) => {
          const value = Number.isNaN(e.target.valueAsNumber)
            ? 0
            : e.target.valueAsNumber;
          persistField(item.id, field, value);
        }}
      />
    </TableCell>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <Button onClick={() => setAdding(true)}>
          <Plus className="size-4" />
          {t("addItem")}
        </Button>
      </div>

      <div className="rounded-lg border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("asset")}</TableHead>
              <TableHead>{t("quantity")}</TableHead>
              <TableHead>{t("unit")}</TableHead>
              <TableHead>{t("almorshedyCost")}</TableHead>
              <TableHead>{t("customerPrice")}</TableHead>
              <TableHead>{t("discount")}</TableHead>
              <TableHead>{t("vatPercent")}</TableHead>
              <TableHead>{t("totalCost")}</TableHead>
              <TableHead>{t("totalRevenue")}</TableHead>
              <TableHead>{t("grandTotal")}</TableHead>
              <TableHead>{t("profit")}</TableHead>
              <TableHead>{t("profitMargin")}</TableHead>
              <TableHead className="text-end">{tCommon("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={13}
                  className="text-center text-muted-foreground py-10"
                >
                  {t("noItems")}
                </TableCell>
              </TableRow>
            )}
            {items.map((item) => {
              const asset = assetById.get(item.masterAssetId);
              const fin = calculateItemFinancials(item);
              return (
                <TableRow key={item.id}>
                  <TableCell className="font-medium min-w-40">
                    {asset ? localizedName(asset, locale) : item.masterAssetId}
                    {item.branches.length > 0 && (
                      <span className="ms-2 text-xs text-muted-foreground">
                        ({item.branches.length})
                      </span>
                    )}
                  </TableCell>
                  {numberCell(item, "quantity")}
                  <TableCell>{item.unit}</TableCell>
                  {numberCell(item, "almorshedyCost")}
                  {numberCell(item, "customerPrice")}
                  {numberCell(item, "discount")}
                  {numberCell(item, "vatPercent")}
                  <TableCell>{formatMoney(fin.totalCost, locale)}</TableCell>
                  <TableCell>{formatMoney(fin.totalRevenue, locale)}</TableCell>
                  <TableCell className="font-medium">
                    {formatMoney(fin.grandTotal, locale)}
                  </TableCell>
                  <TableCell
                    className={
                      fin.profit < 0 ? "text-destructive" : "text-emerald-600"
                    }
                  >
                    {formatMoney(fin.profit, locale)}
                  </TableCell>
                  <TableCell>
                    {formatPercent(fin.profitMargin, locale)}
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("title")}
                        onClick={() => setDistributing(item)}
                      >
                        <GitBranch className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tCommon("remove")}
                        onClick={() => setRemoving(item)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          {items.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={7} className="font-semibold">
                  {t("packageTotals")}
                </TableCell>
                <TableCell className="font-semibold">
                  {formatMoney(totals.totalCost, locale)}
                </TableCell>
                <TableCell className="font-semibold">
                  {formatMoney(totals.totalRevenue, locale)}
                </TableCell>
                <TableCell className="font-semibold">
                  {formatMoney(totals.grandTotal, locale)}
                </TableCell>
                <TableCell className="font-semibold">
                  {formatMoney(totals.profit, locale)}
                </TableCell>
                <TableCell className="font-semibold">
                  {formatPercent(totals.profitMargin, locale)}
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      <AddItemDialog
        open={adding}
        templateId={template.id}
        assets={assets}
        lookups={lookups}
        nextSortOrder={items.length}
        onClose={() => setAdding(false)}
      />

      <BranchDistributionDrawer
        item={distributing}
        branches={branches}
        assetName={
          distributing
            ? localizedName(
                assetById.get(distributing.masterAssetId) ?? {
                  nameAr: "",
                  nameEn: "",
                },
                locale
              )
            : ""
        }
        onClose={() => setDistributing(null)}
      />

      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tCommon("deleteConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("removeItemDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={confirmRemove}>
              {tCommon("remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
