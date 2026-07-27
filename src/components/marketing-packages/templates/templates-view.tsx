"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowUpDown,
  Copy,
  Download,
  Pencil,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PackageTemplate } from "@/domain/marketing-packages/entities/package-template";
import { calculatePackageTotals } from "@/domain/marketing-packages/services/pricing-calculator";
import {
  deletePackageTemplateAction,
  duplicatePackageTemplateAction,
} from "@/actions/marketing-packages/package-templates";
import { formatDate, formatMoney, localizedName } from "@/lib/format";
import { useRouter } from "@/i18n/navigation";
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
import { TemplateFormDialog } from "./template-form-dialog";

type SortKey = "code" | "name" | "basePrice" | "updatedAt";

const STATUSES = ["draft", "active", "archived"] as const;

export function TemplatesView({ templates }: { templates: PackageTemplate[] }) {
  const t = useTranslations("templates");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("status");
  const locale = useLocale();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("updatedAt");
  const [sortAsc, setSortAsc] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<PackageTemplate | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    let result = templates;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.nameEn.toLowerCase().includes(q) ||
          p.nameAr.includes(search) ||
          p.code.toLowerCase().includes(q)
      );
    }
    if (status !== "all") {
      result = result.filter((p) => p.status === status);
    }
    const dir = sortAsc ? 1 : -1;
    return [...result].sort((a, b) => {
      const av = sortKey === "name" ? localizedName(a, locale) : a[sortKey];
      const bv = sortKey === "name" ? localizedName(b, locale) : b[sortKey];
      return av < bv ? -dir : av > bv ? dir : 0;
    });
  }, [templates, search, status, sortKey, sortAsc, locale]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  async function onDuplicate(template: PackageTemplate) {
    setBusy(true);
    try {
      const copy = await duplicatePackageTemplateAction(template.id);
      toast.success(t("duplicateSuccess", { code: copy.code }));
      router.refresh();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await deletePackageTemplateAction(deleting.id);
      toast.success(tCommon("saved"));
      router.refresh();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  function exportCsv() {
    const header = [
      t("code"),
      t("nameEn"),
      t("nameAr"),
      tCommon("status"),
      t("basePrice"),
      t("vatPercent"),
      t("priceBeforeVat"),
      t("priceAfterVat"),
      tCommon("updatedAt"),
    ];
    const rows = filtered.map((p) => {
      const totals = calculatePackageTotals(p.items);
      return [
        p.code,
        p.nameEn,
        p.nameAr,
        p.status,
        p.basePrice,
        p.vatPercent,
        totals.totalRevenue,
        totals.grandTotal,
        p.updatedAt,
      ];
    });
    const csv = [header, ...rows]
      .map((row) =>
        row
          .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
          .join(",")
      )
      .join("\n");
    const blob = new Blob(["﻿" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "package-templates.csv";
    link.click();
    URL.revokeObjectURL(url);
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
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="size-4" />
            {t("exportCsv")}
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="size-4" />
            {tCommon("print")}
          </Button>
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" />
            {t("newTemplate")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 print:hidden">
        <Input
          className="max-w-xs"
          placeholder={t("searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tCommon("all")}</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {tStatus(s)}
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
              {sortableHead(
                "name",
                locale === "ar" ? t("nameAr") : t("nameEn")
              )}
              <TableHead>{t("items")}</TableHead>
              {sortableHead("basePrice", t("basePrice"))}
              <TableHead>{t("priceBeforeVat")}</TableHead>
              <TableHead>{t("priceAfterVat")}</TableHead>
              <TableHead>{tCommon("status")}</TableHead>
              {sortableHead("updatedAt", tCommon("updatedAt"))}
              <TableHead className="text-end print:hidden">
                {tCommon("actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="text-center text-muted-foreground py-10"
                >
                  {tCommon("noResults")}
                </TableCell>
              </TableRow>
            )}
            {filtered.map((template) => {
              const totals = calculatePackageTotals(template.items);
              return (
                <TableRow
                  key={template.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`/marketing-packages/${template.id}`)}
                >
                  <TableCell className="font-mono text-xs">
                    {template.code}
                  </TableCell>
                  <TableCell className="font-medium">
                    {localizedName(template, locale)}
                  </TableCell>
                  <TableCell>
                    {t("itemsCount", { count: template.items.length })}
                  </TableCell>
                  <TableCell>
                    {formatMoney(template.basePrice, locale)}
                  </TableCell>
                  <TableCell>
                    {formatMoney(totals.totalRevenue, locale)}
                  </TableCell>
                  <TableCell>
                    {formatMoney(totals.grandTotal, locale)}
                  </TableCell>
                  <TableCell>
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
                  </TableCell>
                  <TableCell>
                    {formatDate(template.updatedAt, locale)}
                  </TableCell>
                  <TableCell
                    className="text-end print:hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tCommon("edit")}
                        onClick={() =>
                          router.push(`/marketing-packages/${template.id}`)
                        }
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tCommon("duplicate")}
                        disabled={busy}
                        onClick={() => onDuplicate(template)}
                      >
                        <Copy className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tCommon("delete")}
                        onClick={() => setDeleting(template)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <TemplateFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => router.push(`/marketing-packages/${id}`)}
      />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tCommon("deleteConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteTemplateDescription")}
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
