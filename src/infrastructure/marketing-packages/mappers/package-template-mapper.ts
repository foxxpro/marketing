import {
  BranchDistributionEntry,
  PackageTemplate,
  PackageTemplateItem,
  PackageTemplateStatus,
} from "@/domain/marketing-packages/entities/package-template";
import { PackageTemplateInfoInput } from "@/domain/marketing-packages/repositories/package-template-repository";

export interface BranchRow {
  id: string;
  package_template_item_id: string;
  branch_id: string;
  quantity: number;
}

export interface ItemRow {
  id: string;
  package_template_id: string;
  master_asset_id: string;
  quantity: number;
  unit: string;
  duration: string | null;
  almorshedy_cost: number;
  customer_price: number;
  discount: number;
  vat_percent: number;
  sort_order: number;
  branches?: BranchRow[] | null;
}

export interface TemplateRow {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  base_price: number;
  vat_percent: number;
  status: PackageTemplateStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  items?: ItemRow[] | null;
}

function toBranch(row: BranchRow): BranchDistributionEntry {
  return { id: row.id, branchId: row.branch_id, quantity: row.quantity };
}

function toItem(row: ItemRow): PackageTemplateItem {
  return {
    id: row.id,
    packageTemplateId: row.package_template_id,
    masterAssetId: row.master_asset_id,
    quantity: row.quantity,
    unit: row.unit,
    duration: row.duration,
    almorshedyCost: row.almorshedy_cost,
    customerPrice: row.customer_price,
    discount: row.discount,
    vatPercent: row.vat_percent,
    sortOrder: row.sort_order,
    branches: (row.branches ?? []).map(toBranch),
  };
}

export function toPackageTemplate(row: TemplateRow): PackageTemplate {
  return {
    id: row.id,
    code: row.code,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    descriptionAr: row.description_ar,
    descriptionEn: row.description_en,
    basePrice: row.base_price,
    vatPercent: row.vat_percent,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: (row.items ?? [])
      .map(toItem)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

export function toTemplateRow(
  data: Partial<PackageTemplateInfoInput>
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (data.code !== undefined) row.code = data.code;
  if (data.nameAr !== undefined) row.name_ar = data.nameAr;
  if (data.nameEn !== undefined) row.name_en = data.nameEn;
  if (data.descriptionAr !== undefined) row.description_ar = data.descriptionAr;
  if (data.descriptionEn !== undefined) row.description_en = data.descriptionEn;
  if (data.basePrice !== undefined) row.base_price = data.basePrice;
  if (data.vatPercent !== undefined) row.vat_percent = data.vatPercent;
  if (data.status !== undefined) row.status = data.status;
  return row;
}
