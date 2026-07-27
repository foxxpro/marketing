"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Campaign } from "@/domain/campaigns/entities/campaign";
import { Company } from "@/domain/companies/entities/company";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { deleteCampaignAction } from "@/actions/marketing-packages/campaigns";
import { localizedName } from "@/lib/format";
import { buildLookupMap, resolveLookupName } from "@/lib/lookups";
import { Link } from "@/i18n/navigation";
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
import { NewCampaignDialog, TemplateOption } from "./new-campaign-dialog";

export function CampaignsView({
  campaigns,
  companies,
  templates,
  lookups,
}: {
  campaigns: Campaign[];
  companies: Company[];
  templates: TemplateOption[];
  lookups: LookupValue[];
}) {
  const t = useTranslations("campaigns");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const lookupMap = useMemo(() => buildLookupMap(lookups), [lookups]);
  const companyById = useMemo(
    () => new Map(companies.map((c) => [c.id, c])),
    [companies]
  );

  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Campaign | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    if (!search) return campaigns;
    const q = search.toLowerCase();
    return campaigns.filter(
      (c) =>
        c.nameEn.toLowerCase().includes(q) ||
        c.nameAr.includes(search) ||
        c.code.toLowerCase().includes(q)
    );
  }, [campaigns, search]);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteCampaignAction(deleting.id);
      toast.success(tCommon("saved"));
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  const GoIcon = locale === "ar" ? ArrowRight : Pencil;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Button onClick={() => setCreating(true)} disabled={companies.length === 0}>
          <Plus className="size-4" />
          {t("newCampaign")}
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
              <TableHead>{t("company")}</TableHead>
              <TableHead>{t("type")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("assets")}</TableHead>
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
            {filtered.map((campaign) => {
              const company = companyById.get(campaign.companyId);
              return (
                <TableRow key={campaign.id}>
                  <TableCell className="font-mono text-xs">
                    {campaign.code}
                  </TableCell>
                  <TableCell className="font-medium">
                    {localizedName(campaign, locale)}
                  </TableCell>
                  <TableCell>
                    {company ? localizedName(company, locale) : "—"}
                  </TableCell>
                  <TableCell>
                    {resolveLookupName(
                      lookupMap,
                      campaign.campaignTypeId,
                      locale
                    ) || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {resolveLookupName(
                        lookupMap,
                        campaign.statusId,
                        locale
                      ) || "—"}
                    </Badge>
                  </TableCell>
                  <TableCell>{campaign.assets.length}</TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex gap-1">
                      <Button variant="ghost" size="icon" asChild>
                        <Link
                          href={`/campaigns/${campaign.id}`}
                          aria-label={tCommon("edit")}
                        >
                          <GoIcon className="size-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={tCommon("delete")}
                        onClick={() => setDeleting(campaign)}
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

      <NewCampaignDialog
        open={creating}
        companies={companies}
        templates={templates}
        lookups={lookups}
        onClose={() => setCreating(false)}
      />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tCommon("deleteConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteCampaignDescription")}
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
