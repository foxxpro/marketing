import { AssetImage, MasterAsset } from "@/domain/marketing-packages/entities/master-asset";

export interface AssetImageRow {
  id: string;
  url: string;
  is_primary: boolean;
  sort_order: number;
}

export interface MasterAssetRow {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  category_id: string;
  unit_id: string;
  status_id: string | null;
  asset_type: "physical" | "digital";
  default_cost: number;
  default_price: number;
  is_active: boolean;
  is_available: boolean;
  mall: string | null;
  branch_id: string | null;
  floor: string | null;
  zone: string | null;
  location_code: string | null;
  description_ar: string | null;
  description_en: string | null;
  images?: AssetImageRow[] | null;
  created_at: string;
  updated_at: string;
}

function toImage(row: AssetImageRow): AssetImage {
  return {
    id: row.id,
    url: row.url,
    isPrimary: row.is_primary,
    sortOrder: row.sort_order,
  };
}

export function toMasterAsset(row: MasterAssetRow): MasterAsset {
  return {
    id: row.id,
    code: row.code,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    categoryId: row.category_id,
    unitId: row.unit_id,
    statusId: row.status_id,
    assetType: row.asset_type,
    defaultCost: row.default_cost,
    defaultPrice: row.default_price,
    isActive: row.is_active,
    isAvailable: row.is_available,
    mall: row.mall,
    branchId: row.branch_id,
    floor: row.floor,
    zone: row.zone,
    locationCode: row.location_code,
    descriptionAr: row.description_ar,
    descriptionEn: row.description_en,
    images: (row.images ?? []).map(toImage).sort((a, b) => a.sortOrder - b.sortOrder),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toMasterAssetRow(
  data: Partial<Omit<MasterAsset, "id" | "createdAt" | "updatedAt">>
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (data.code !== undefined) row.code = data.code;
  if (data.nameAr !== undefined) row.name_ar = data.nameAr;
  if (data.nameEn !== undefined) row.name_en = data.nameEn;
  if (data.categoryId !== undefined) row.category_id = data.categoryId;
  if (data.unitId !== undefined) row.unit_id = data.unitId;
  if (data.statusId !== undefined) row.status_id = data.statusId;
  if (data.assetType !== undefined) row.asset_type = data.assetType;
  if (data.defaultCost !== undefined) row.default_cost = data.defaultCost;
  if (data.defaultPrice !== undefined) row.default_price = data.defaultPrice;
  if (data.isActive !== undefined) row.is_active = data.isActive;
  if (data.isAvailable !== undefined) row.is_available = data.isAvailable;
  if (data.mall !== undefined) row.mall = data.mall;
  if (data.branchId !== undefined) row.branch_id = data.branchId;
  if (data.floor !== undefined) row.floor = data.floor;
  if (data.zone !== undefined) row.zone = data.zone;
  if (data.locationCode !== undefined) row.location_code = data.locationCode;
  if (data.descriptionAr !== undefined) row.description_ar = data.descriptionAr;
  if (data.descriptionEn !== undefined) row.description_en = data.descriptionEn;
  return row;
}
