"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  LookupType,
  LookupValue,
} from "@/domain/settings/entities/lookup-value";
import { deleteLookupAction } from "@/actions/marketing-packages/settings";
import { localizedName } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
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
import { LookupFormDialog } from "./lookup-form-dialog";

const TYPES: LookupType[] = [
  "asset_category",
  "unit",
  "status",
  "company_category",
  "campaign_type",
  "payment_method",
  "contract_type",
];

export function SettingsView({ lookups }: { lookups: LookupValue[] }) {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const [activeType, setActiveType] = useState<LookupType>("asset_category");
  const [editing, setEditing] = useState<LookupValue | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<LookupValue | null>(null);
  const [busy, setBusy] = useState(false);

  const byType = useMemo(() => {
    const map = new Map<LookupType, LookupValue[]>();
    for (const type of TYPES) {
      map.set(
        type,
        lookups
          .filter((l) => l.lookupType === type)
          .sort((a, b) => a.sortOrder - b.sortOrder)
      );
    }
    return map;
  }, [lookups]);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteLookupAction(deleting.id);
      toast.success(tCommon("saved"));
    } catch {
      toast.error(t("systemCannotDelete"));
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
          {t("newValue")}
        </Button>
      </div>

      <Tabs
        value={activeType}
        onValueChange={(v) => setActiveType(v as LookupType)}
      >
        <TabsList className="flex-wrap h-auto">
          {TYPES.map((type) => (
            <TabsTrigger key={type} value={type}>
              {t(`types.${type}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        {TYPES.map((type) => (
          <TabsContent key={type} value={type}>
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("code")}</TableHead>
                    <TableHead>{t("nameEn")}</TableHead>
                    <TableHead>{t("nameAr")}</TableHead>
                    <TableHead>{t("domain")}</TableHead>
                    <TableHead>{t("sortOrder")}</TableHead>
                    <TableHead>{t("active")}</TableHead>
                    <TableHead className="text-end">
                      {tCommon("actions")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(byType.get(type) ?? []).map((value) => (
                    <TableRow key={value.id}>
                      <TableCell className="font-mono text-xs">
                        {value.code}
                      </TableCell>
                      <TableCell>{value.nameEn}</TableCell>
                      <TableCell dir="rtl">{value.nameAr}</TableCell>
                      <TableCell>{value.domain ?? "—"}</TableCell>
                      <TableCell>{value.sortOrder}</TableCell>
                      <TableCell>
                        <Badge
                          variant={value.isActive ? "default" : "secondary"}
                        >
                          {value.isActive
                            ? tCommon("active")
                            : tCommon("inactive")}
                        </Badge>
                        {value.isSystem && (
                          <Badge variant="outline" className="ms-1">
                            {t("system")}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="inline-flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={tCommon("edit")}
                            onClick={() => setEditing(value)}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={tCommon("delete")}
                            disabled={value.isSystem}
                            onClick={() => setDeleting(value)}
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
            <p className="mt-2 text-xs text-muted-foreground">
              {locale === "ar"
                ? "القيم النظامية مطلوبة لمنطق التطبيق."
                : "System values are required by application logic."}
            </p>
          </TabsContent>
        ))}
      </Tabs>

      <LookupFormDialog
        open={creating || editing !== null}
        value={editing}
        defaultType={activeType}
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
              {t("deleteValueDescription")}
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
