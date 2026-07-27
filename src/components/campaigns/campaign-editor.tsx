"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, GitBranch, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Campaign, CampaignAsset } from "@/domain/campaigns/entities/campaign";
import { Company } from "@/domain/companies/entities/company";
import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { BranchRecord } from "@/infrastructure/marketing-packages/repositories/in-memory/store";
import { calculateCampaignAssetFinancials } from "@/domain/marketing-packages/services/pricing-calculator";
import {
  addCampaignAssetAction,
  removeCampaignAssetAction,
  updateCampaignAssetAction,
} from "@/actions/marketing-packages/campaigns";
import { formatMoney, formatPercent, localizedName } from "@/lib/format";
import { buildLookupMap } from "@/lib/lookups";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CampaignBranchDrawer } from "./campaign-branch-drawer";

type EditableField =
  | "quantity"
  | "durationMonths"
  | "almorshedyCost"
  | "customerPrice"
  | "discount"
  | "vatPercent";

export function CampaignEditor({
  campaign,
  company,
  assets,
  branches,
  lookups,
}: {
  campaign: Campaign;
  company: Company | null;
  assets: MasterAsset[];
  branches: BranchRecord[];
  lookups: LookupValue[];
}) {
  const t = useTranslations("campaigns");
  const tItems = useTranslations("items");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const lookupMap = useMemo(() => buildLookupMap(lookups), [lookups]);
  const assetById = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets]
  );

  const [rows, setRows] = useState<CampaignAsset[]>(campaign.assets);
  const [removing, setRemoving] = useState<CampaignAsset | null>(null);
  const [distributing, setDistributing] = useState<CampaignAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const [addingAssetId, setAddingAssetId] = useState<string>("");

  useEffect(() => {
    setRows(campaign.assets);
  }, [campaign.assets]);

  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;

  const totals = rows.reduce(
    (acc, row) => {
      const fin = calculateCampaignAssetFinancials(row, row.durationMonths);
      acc.cost += fin.totalCost;
      acc.revenue += fin.totalRevenue;
      acc.profit += fin.profit;
      acc.monthly += fin.monthlyRevenue;
      acc.annual += fin.annualRevenue;
      return acc;
    },
    { cost: 0, revenue: 0, profit: 0, monthly: 0, annual: 0 }
  );

  function updateLocal(assetId: string, field: EditableField, value: number) {
    setRows((prev) =>
      prev.map((r) => (r.id === assetId ? { ...r, [field]: value } : r))
    );
  }

  async function persist(assetId: string, field: EditableField, value: number) {
    try {
      await updateCampaignAssetAction(campaign.id, assetId, { [field]: value });
    } catch {
      toast.error(tCommon("error"));
    }
  }

  async function onAddAsset() {
    const asset = assetById.get(addingAssetId);
    if (!asset) return;
    setBusy(true);
    try {
      await addCampaignAssetAction(campaign.id, {
        masterAssetId: asset.id,
        sourcePackageTemplateItemId: null,
        quantity: 1,
        unit: lookupMap.get(asset.unitId)?.code ?? "",
        duration: null,
        durationMonths: 0,
        almorshedyCost: asset.defaultCost,
        customerPrice: asset.defaultPrice,
        discount: 0,
        vatPercent: 15,
        sortOrder: rows.length,
      });
      toast.success(tCommon("saved"));
      setAddingAssetId("");
      router.refresh();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    setBusy(true);
    try {
      await removeCampaignAssetAction(campaign.id, removing.id);
      toast.success(tCommon("saved"));
      router.refresh();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  }

  const numberInput = (row: CampaignAsset, field: EditableField) => (
    <Input
      type="number"
      step="any"
      min="0"
      className="w-24 text-end"
      value={row[field]}
      onChange={(e) =>
        updateLocal(
          row.id,
          field,
          Number.isNaN(e.target.valueAsNumber) ? 0 : e.target.valueAsNumber
        )
      }
      onBlur={(e) =>
        persist(
          row.id,
          field,
          Number.isNaN(e.target.valueAsNumber) ? 0 : e.target.valueAsNumber
        )
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/campaigns" aria-label={t("title")}>
            <BackIcon className="size-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">
            {localizedName(campaign, locale)}
          </h1>
          <p className="text-sm text-muted-foreground font-mono">
            {campaign.code}
            {company ? ` · ${localizedName(company, locale)}` : ""}
          </p>
        </div>
      </div>

      {campaign.sourcePackageTemplateId && (
        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          <Badge variant="outline" className="me-2">
            {t("sourceTemplate")}
          </Badge>
          {t("clonedNotice")}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("financialSummary")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: tItems("totalCost"), value: formatMoney(totals.cost, locale) },
              { label: tItems("totalRevenue"), value: formatMoney(totals.revenue, locale) },
              { label: tItems("profit"), value: formatMoney(totals.profit, locale) },
              { label: t("monthlyRevenue"), value: formatMoney(totals.monthly, locale) },
              { label: t("annualRevenue"), value: formatMoney(totals.annual, locale) },
            ].map((entry) => (
              <div key={entry.label} className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  {entry.label}
                </span>
                <span className="text-lg font-semibold">{entry.value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Separator />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t("assets")}</h2>
        <div className="flex gap-2">
          <Select value={addingAssetId} onValueChange={setAddingAssetId}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder={tItems("selectAsset")} />
            </SelectTrigger>
            <SelectContent>
              {assets.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {localizedName(a, locale)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={onAddAsset} disabled={!addingAssetId || busy}>
            <Plus className="size-4" />
            {t("addAsset")}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tItems("asset")}</TableHead>
              <TableHead>{tItems("quantity")}</TableHead>
              <TableHead>{t("durationMonths")}</TableHead>
              <TableHead>{tItems("almorshedyCost")}</TableHead>
              <TableHead>{tItems("customerPrice")}</TableHead>
              <TableHead>{tItems("discount")}</TableHead>
              <TableHead>{tItems("profit")}</TableHead>
              <TableHead>{t("annualRevenue")}</TableHead>
              <TableHead className="text-end">{tCommon("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground py-10">
                  {t("noAssets")}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => {
              const asset = assetById.get(row.masterAssetId);
              const fin = calculateCampaignAssetFinancials(
                row,
                row.durationMonths
              );
              return (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">
                    {asset ? localizedName(asset, locale) : row.masterAssetId}
                  </TableCell>
                  <TableCell>{numberInput(row, "quantity")}</TableCell>
                  <TableCell>{numberInput(row, "durationMonths")}</TableCell>
                  <TableCell>{numberInput(row, "almorshedyCost")}</TableCell>
                  <TableCell>{numberInput(row, "customerPrice")}</TableCell>
                  <TableCell>{numberInput(row, "discount")}</TableCell>
                  <TableCell>{formatMoney(fin.profit, locale)}</TableCell>
                  <TableCell>{formatMoney(fin.annualRevenue, locale)}</TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tItems("title")}
                        onClick={() => setDistributing(row)}
                      >
                        <GitBranch className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tCommon("remove")}
                        onClick={() => setRemoving(row)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          {rows.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold">
                  {tItems("packageTotals")}
                </TableCell>
                <TableCell colSpan={5} />
                <TableCell className="font-semibold">
                  {formatMoney(totals.profit, locale)}
                </TableCell>
                <TableCell className="font-semibold">
                  {formatMoney(totals.annual, locale)}
                </TableCell>
                <TableCell className="text-end text-xs text-muted-foreground">
                  {formatPercent(
                    totals.revenue === 0 ? 0 : totals.profit / totals.revenue,
                    locale
                  )}
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      <CampaignBranchDrawer
        campaignId={campaign.id}
        asset={distributing}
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
              {tItems("removeItemDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={confirmRemove}>
              {tCommon("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
