"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CampaignAsset } from "@/domain/campaigns/entities/campaign";
import { BranchRecord } from "@/infrastructure/marketing-packages/repositories/in-memory/store";
import { validateBranchDistribution } from "@/domain/marketing-packages/services/pricing-calculator";
import { setCampaignAssetBranchesAction } from "@/actions/marketing-packages/campaigns";
import { formatNumber, localizedName } from "@/lib/format";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AllocationDraft {
  branchId: string;
  quantity: number;
}

export function CampaignBranchDrawer({
  campaignId,
  asset,
  branches,
  assetName,
  onClose,
}: {
  campaignId: string;
  asset: CampaignAsset | null;
  branches: BranchRecord[];
  assetName: string;
  onClose: () => void;
}) {
  const t = useTranslations("branches");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const [allocations, setAllocations] = useState<AllocationDraft[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (asset) {
      setAllocations(
        asset.branches.map((b) => ({
          branchId: b.branchId,
          quantity: b.quantity,
        }))
      );
    }
  }, [asset]);

  const distribution = validateBranchDistribution(
    asset?.quantity ?? 0,
    allocations
  );

  const usedBranchIds = useMemo(
    () => new Set(allocations.map((a) => a.branchId)),
    [allocations]
  );
  const availableBranches = branches.filter((b) => !usedBranchIds.has(b.id));

  function addRow() {
    const next = availableBranches[0];
    if (!next) return;
    setAllocations((prev) => [...prev, { branchId: next.id, quantity: 0 }]);
  }

  async function onSave() {
    if (!asset || distribution.isOverAllocated) return;
    setSaving(true);
    try {
      await setCampaignAssetBranchesAction(
        campaignId,
        asset.id,
        asset.quantity,
        allocations
          .filter((a) => a.quantity > 0)
          .map((a) => ({
            branchId: a.branchId,
            quantity: a.quantity,
            unitId: null,
            startDate: null,
            endDate: null,
            notes: null,
          }))
      );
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
    <Drawer open={asset !== null} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-lg">
          <DrawerHeader>
            <DrawerTitle>{t("title")}</DrawerTitle>
            <DrawerDescription>{assetName}</DrawerDescription>
          </DrawerHeader>

          <div className="flex flex-col gap-4 px-4">
            <div className="grid grid-cols-3 gap-3 rounded-lg border p-3 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("totalQuantity")}
                </div>
                <div className="font-medium">
                  {formatNumber(distribution.totalQuantity, locale)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("allocated")}
                </div>
                <div className="font-medium">
                  {formatNumber(distribution.allocatedQuantity, locale)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("remaining")}
                </div>
                <div
                  className={
                    distribution.isOverAllocated
                      ? "font-medium text-destructive"
                      : "font-medium"
                  }
                >
                  {formatNumber(distribution.remainingQuantity, locale)}
                </div>
              </div>
            </div>

            {distribution.isOverAllocated && (
              <p className="text-sm text-destructive">{t("overAllocated")}</p>
            )}
            {allocations.length === 0 && (
              <p className="text-sm text-muted-foreground">{t("noBranches")}</p>
            )}

            {allocations.map((allocation, index) => {
              const otherUsed = new Set(
                allocations.filter((_, i) => i !== index).map((a) => a.branchId)
              );
              return (
                <div key={index} className="flex items-center gap-2">
                  <Select
                    value={allocation.branchId}
                    onValueChange={(branchId) =>
                      setAllocations((prev) =>
                        prev.map((a, i) => (i === index ? { ...a, branchId } : a))
                      )
                    }
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder={t("selectBranch")} />
                    </SelectTrigger>
                    <SelectContent>
                      {branches
                        .filter((b) => !otherUsed.has(b.id))
                        .map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {localizedName(branch, locale)}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    className="w-32 text-end"
                    value={allocation.quantity}
                    onChange={(e) =>
                      setAllocations((prev) =>
                        prev.map((a, i) =>
                          i === index
                            ? {
                                ...a,
                                quantity: Number.isNaN(e.target.valueAsNumber)
                                  ? 0
                                  : e.target.valueAsNumber,
                              }
                            : a
                        )
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={tCommon("remove")}
                    onClick={() =>
                      setAllocations((prev) => prev.filter((_, i) => i !== index))
                    }
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              );
            })}

            <Button
              variant="outline"
              onClick={addRow}
              disabled={availableBranches.length === 0}
            >
              <Plus className="size-4" />
              {t("addBranch")}
            </Button>
          </div>

          <DrawerFooter>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                {tCommon("cancel")}
              </Button>
              <Button
                onClick={onSave}
                disabled={saving || distribution.isOverAllocated}
              >
                {saving ? tCommon("saving") : tCommon("save")}
              </Button>
            </div>
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
