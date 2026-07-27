"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Company } from "@/domain/companies/entities/company";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import {
  createCampaignAction,
  createCampaignFromTemplateAction,
} from "@/actions/marketing-packages/campaigns";
import { lookupsByType } from "@/lib/lookups";
import { localizedName } from "@/lib/format";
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

export interface TemplateOption {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
}

const NONE = "__none__";

export function NewCampaignDialog({
  open,
  companies,
  templates,
  lookups,
  onClose,
}: {
  open: boolean;
  companies: Company[];
  templates: TemplateOption[];
  lookups: LookupValue[];
  onClose: () => void;
}) {
  const t = useTranslations("campaigns");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const types = lookupsByType(lookups, "campaign_type");
  const statuses = lookupsByType(lookups, "status", "campaign");

  const [code, setCode] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [templateId, setTemplateId] = useState<string>(NONE);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setCode("");
      setNameAr("");
      setNameEn("");
      setCompanyId(companies[0]?.id ?? "");
      setTemplateId(NONE);
    }
  }, [open, companies]);

  async function onSubmit() {
    if (!companyId || !code || !nameEn || !nameAr) {
      toast.error(tCommon("error"));
      return;
    }
    setSaving(true);
    const fromTemplate = templateId !== NONE;
    const info = {
      companyId,
      code,
      nameAr,
      nameEn,
      campaignTypeId:
        types.find((x) => x.code === (fromTemplate ? "package" : "custom"))
          ?.id ?? null,
      statusId: statuses.find((x) => x.code === "draft")?.id ?? null,
      sourcePackageTemplateId: null,
      vatPercent: 15,
      startDate: null,
      endDate: null,
    };
    try {
      const created = fromTemplate
        ? await createCampaignFromTemplateAction(info, templateId)
        : await createCampaignAction(info);
      toast.success(tCommon("saved"));
      onClose();
      router.push(`/campaigns/${created.id}`);
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("newCampaign")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label>{t("company")}</Label>
            <Select value={companyId} onValueChange={setCompanyId}>
              <SelectTrigger>
                <SelectValue placeholder={t("selectCompany")} />
              </SelectTrigger>
              <SelectContent>
                {companies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {localizedName(c, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>{t("code")}</Label>
              <Input value={code} dir="ltr" onChange={(e) => setCode(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label>{t("fromTemplate")}</Label>
              <Select value={templateId} onValueChange={setTemplateId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("blankCampaign")}</SelectItem>
                  {templates.map((tpl) => (
                    <SelectItem key={tpl.id} value={tpl.id}>
                      {localizedName(tpl, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label>{t("nameEn")}</Label>
            <Input value={nameEn} dir="ltr" onChange={(e) => setNameEn(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>{t("nameAr")}</Label>
            <Input value={nameAr} dir="rtl" onChange={(e) => setNameAr(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {tCommon("cancel")}
            </Button>
            <Button onClick={onSubmit} disabled={saving}>
              {saving ? tCommon("saving") : tCommon("create")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
