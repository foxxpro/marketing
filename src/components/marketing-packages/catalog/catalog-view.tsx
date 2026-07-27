"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpDown, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { deleteMasterAssetAction } from "@/actions/marketing-packages/master-assets";
import { formatMoney, localizedName } from "@/lib/format";
import { buildLookupMap, lookupsByType, resolveLookupName } from "@/lib/lookups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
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
import { AssetFormDialog } from "./asset-form-dialog";

type SortKey = "code" | "name" | "defaultCost" | "defaultPrice";

export function CatalogView({
  assets,
  lookups,
}: {
  assets: MasterAsset[];
  lookups: LookupValue[];
}) {
  const t = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const lookupMap = useMemo(() => buildLookupMap(lookups), [lookups]);
  const categories = useMemo(
    () => lookupsByType(lookups, "asset_category"),
    [lookups]
  );

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("code");
  const [sortAsc, setSortAsc] = useState(true);
  const [editing, setEditing] = useState<MasterAsset | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<MasterAsset | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    let result = assets;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (a) =>
          a.nameEn.toLowerCase().includes(q) ||
          a.nameAr.includes(search) ||
          a.code.toLowerCase().includes(q)
      );
    }
    if (category !== "all") {
      result = result.filter((a) => a.categoryId === category);
    }
    const dir = sortAsc ? 1 : -1;
    return [...result].sort((a, b) => {
      const av = sortKey === "name" ? localizedName(a, locale) : a[sortKey];
      const bv = sortKey === "name" ? localizedName(b, locale) : b[sortKey];
      return av < bv ? -dir : av > bv ? dir : 0;
    });
  }, [assets, search, category, sortKey, sortAsc, locale]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteMasterAssetAction(deleting.id);
      toast.success(tCommon("saved"));
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  const sortableHead = (key: SortKey, label: string) => (
    <TableHead>
      <button
        type="button"
        className="inline-flex items-center gap-1 hover:text-foreground"
        onClick={() => toggleSort(key)}
      >
        {label}
        <ArrowUpDown className="size-3.5" />
      </button>
    </TableHead>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" />
          {t("newAsset")}
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          className="max-w-xs"
          placeholder={t("searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tCommon("all")}</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {localizedName(c, locale)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {sortableHead("code", t("code"))}
              {sortableHead("name", locale === "ar" ? t("nameAr") : t("nameEn"))}
              <TableHead>{t("category")}</TableHead>
              <TableHead>{t("unitType")}</TableHead>
              {sortableHead("defaultCost", t("defaultCost"))}
              {sortableHead("defaultPrice", t("defaultPrice"))}
              <TableHead>{tCommon("status")}</TableHead>
              <TableHead className="text-end">{tCommon("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center text-muted-foreground py-10"
                >
                  {tCommon("noResults")}
                </TableCell>
              </TableRow>
            )}
            {filtered.map((asset) => (
              <TableRow key={asset.id}>
                <TableCell className="font-mono text-xs">{asset.code}</TableCell>
                <TableCell className="font-medium">
                  {localizedName(asset, locale)}
                </TableCell>
                <TableCell>
                  {resolveLookupName(lookupMap, asset.categoryId, locale)}
                </TableCell>
                <TableCell>
                  {resolveLookupName(lookupMap, asset.unitId, locale)}
                </TableCell>
                <TableCell>{formatMoney(asset.defaultCost, locale)}</TableCell>
                <TableCell>{formatMoney(asset.defaultPrice, locale)}</TableCell>
                <TableCell>
                  <Badge variant={asset.isActive ? "default" : "secondary"}>
                    {asset.isActive ? tCommon("active") : tCommon("inactive")}
                  </Badge>
                </TableCell>
                <TableCell className="text-end">
                  <div className="inline-flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={tCommon("edit")}
                      onClick={() => setEditing(asset)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={tCommon("delete")}
                      onClick={() => setDeleting(asset)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AssetFormDialog
        open={creating || editing !== null}
        asset={editing}
        lookups={lookups}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tCommon("deleteConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteAssetDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={confirmDelete}>
              {tCommon("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
