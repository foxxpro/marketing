export interface AssetImage {
  id: string;
  url: string;
  isPrimary: boolean;
  sortOrder: number;
}

export type AssetType = "physical" | "digital";

export interface MasterAsset {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  categoryId: string;
  unitId: string;
  statusId: string | null;
  assetType: AssetType;
  defaultCost: number;
  defaultPrice: number;
  isActive: boolean;
  isAvailable: boolean;
  // Physical location tracking (null for digital assets).
  mall: string | null;
  branchId: string | null;
  floor: string | null;
  zone: string | null;
  locationCode: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  images: AssetImage[];
  createdAt: string;
  updatedAt: string;
}
