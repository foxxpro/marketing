"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { calculateItemFinancials } from "@/domain/marketing-packages/services/pricing-calculator";
import { addPackageTemplateItemAction } from "@/actions/marketing-packages/package-templates";
import { formatMoney, formatPercent, localizedName } from "@/lib/format";
import { buildLookupMap } from "@/lib/lookups";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DraftItem {
  masterAssetId: string;
  quantity: number;
  unit: string;
  duration: string;
  almorshedyCost: number;
  customerPrice: number;
  discount: number;
  vatPercent: number;
}

const EMPTY: DraftItem = {
  masterAssetId: "",
  quantity: 1,
  unit: "",
  duration: "",
  almorshedyCost: 0,
  customerPrice: 0,
  discount: 0,
  vatPercent: 15,
};

export function AddItemDialog({
  open,
  templateId,
  assets,
  lookups,
  nextSortOrder,
  onClose,
}: {
  open: boolean;
  templateId: string;
  assets: MasterAsset[];
  lookups: LookupValue[];
  nextSortOrder: number;
  onClose: () => void;
}) {
  const t = useTranslations("items");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const lookupMap = buildLookupMap(lookups);

  const [draft, setDraft] = useState<DraftItem>(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setDraft(EMPTY);
  }, [open]);

  const fin = calculateItemFinancials(draft);

  function onAssetChange(assetId: string) {
    const asset = assets.find((a) => a.id === assetId);
    if (!asset) return;
    setDraft((prev) => ({
      ...prev,
      masterAssetId: assetId,
      // Store the unit's stable code so the item label stays locale-agnostic.
      unit: lookupMap.get(asset.unitId)?.code ?? "",
      almorshedyCost: asset.defaultCost,
      customerPrice: asset.defaultPrice,
    }));
  }

  function numberField(
    label: string,
    key: keyof Pick<
      DraftItem,
      "quantity" | "almorshedyCost" | "customerPrice" | "discount" | "vatPercent"
    >
  ) {
    return (
      <div className="grid gap-2">
        <Label>{label}</Label>
        <Input
          type="number"
          step="any"
          min="0"
          value={draft[key]}
          onChange={(e) =>
            setDraft((prev) => ({
              ...prev,
              [key]: Number.isNaN(e.target.valueAsNumber)
                ? 0
                : e.target.valueAsNumber,
            }))
          }
        />
      </div>
    );
  }

  async function onSave() {
    if (!draft.masterAssetId) return;
    setSaving(true);
    try {
      await addPackageTemplateItemAction(templateId, {
        masterAssetId: draft.masterAssetId,
        quantity: draft.quantity,
        unit: draft.unit,
        duration: draft.duration || null,
        almorshedyCost: draft.almorshedyCost,
        customerPrice: draft.customerPrice,
        discount: draft.discount,
        vatPercent: draft.vatPercent,
        sortOrder: nextSortOrder,
      });
      toast.success(tCommon("saved"));
      router.refresh();
      onClose();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("addItem")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label>{t("asset")}</Label>
            <Select value={draft.masterAssetId} onValueChange={onAssetChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("selectAsset")} />
              </SelectTrigger>
              <SelectContent>
                {assets.map((asset) => (
                  <SelectItem key={asset.id} value={asset.id}>
                    {localizedName(asset, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {numberField(t("quantity"), "quantity")}
            <div className="grid gap-2">
              <Label>{t("unit")}</Label>
              <Input
                value={draft.unit}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, unit: e.target.value }))
                }
              />
            </div>
            <div className="grid gap-2">
              <Label>{t("duration")}</Label>
              <Input
                value={draft.duration}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, duration: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4">
            {numberField(t("almorshedyCost"), "almorshedyCost")}
            {numberField(t("customerPrice"), "customerPrice")}
            {numberField(t("discount"), "discount")}
            {numberField(t("vatPercent"), "vatPercent")}
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-lg border p-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground">
                {t("totalCost")}
              </div>
              <div className="font-medium">
                {formatMoney(fin.totalCost, locale)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                {t("grandTotal")}
              </div>
              <div className="font-medium">
                {formatMoney(fin.grandTotal, locale)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                {t("profitMargin")}
              </div>
              <div className="font-medium">
                {formatPercent(fin.profitMargin, locale)}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {tCommon("cancel")}
            </Button>
            <Button
              onClick={onSave}
              disabled={saving || !draft.masterAssetId}
            >
              {saving ? tCommon("saving") : tCommon("add")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
