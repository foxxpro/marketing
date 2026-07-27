"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Company, CompanyTotals } from "@/domain/companies/entities/company";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { deleteCompanyAction } from "@/actions/marketing-packages/companies";
import { formatMoney, formatNumber, localizedName } from "@/lib/format";
import { buildLookupMap, resolveLookupName } from "@/lib/lookups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { CompanyFormDialog } from "./company-form-dialog";

export function CompaniesView({
  companies,
  totals,
  lookups,
}: {
  companies: Company[];
  totals: CompanyTotals[];
  lookups: LookupValue[];
}) {
  const t = useTranslations("companies");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const lookupMap = useMemo(() => buildLookupMap(lookups), [lookups]);
  const totalsById = useMemo(
    () => new Map(totals.map((x) => [x.companyId, x])),
    [totals]
  );

  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Company | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Company | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    if (!search) return companies;
    const q = search.toLowerCase();
    return companies.filter(
      (c) =>
        c.nameEn.toLowerCase().includes(q) ||
        c.nameAr.includes(search) ||
        c.code.toLowerCase().includes(q)
    );
  }, [companies, search]);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteCompanyAction(deleting.id);
      toast.success(tCommon("saved"));
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" />
          {t("newCompany")}
        </Button>
      </div>

      <Input
        className="max-w-xs"
        placeholder={t("searchPlaceholder")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="rounded-lg border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("code")}</TableHead>
              <TableHead>{locale === "ar" ? t("nameAr") : t("nameEn")}</TableHead>
              <TableHead>{t("category")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("campaignCount")}</TableHead>
              <TableHead>{t("revenue")}</TableHead>
              <TableHead className="text-end">{tCommon("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center text-muted-foreground py-10"
                >
                  {tCommon("noResults")}
                </TableCell>
              </TableRow>
            )}
            {filtered.map((company) => {
              const ct = totalsById.get(company.id);
              return (
                <TableRow key={company.id}>
                  <TableCell className="font-mono text-xs">
                    {company.code}
                  </TableCell>
                  <TableCell className="font-medium">
                    {localizedName(company, locale)}
                  </TableCell>
                  <TableCell>
                    {resolveLookupName(lookupMap, company.categoryId, locale)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {resolveLookupName(lookupMap, company.statusId, locale) ||
                        "—"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {formatNumber(ct?.campaignCount ?? 0, locale)}
                  </TableCell>
                  <TableCell>
                    {formatMoney(ct?.totalRevenue ?? 0, locale)}
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        title="Company 360° View"
                      >
                        <a href={`/${locale}/companies/${company.id}`}>
                          <Eye className="size-4 text-primary" />
                        </a>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tCommon("edit")}
                        onClick={() => setEditing(company)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tCommon("delete")}
                        onClick={() => setDeleting(company)}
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

      <CompanyFormDialog
        open={creating || editing !== null}
        company={editing}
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
              {t("deleteCompanyDescription")}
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
