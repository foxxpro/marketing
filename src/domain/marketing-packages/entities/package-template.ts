export type PackageTemplateStatus = "draft" | "active" | "archived";

export interface BranchDistributionEntry {
  id: string;
  branchId: string;
  quantity: number;
}

export interface PackageTemplateItem {
  id: string;
  packageTemplateId: string;
  masterAssetId: string;
  quantity: number;
  unit: string;
  duration: string | null;
  almorshedyCost: number;
  customerPrice: number;
  discount: number;
  vatPercent: number;
  sortOrder: number;
  branches: BranchDistributionEntry[];
}

export interface PackageTemplate {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  basePrice: number;
  vatPercent: number;
  status: PackageTemplateStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  items: PackageTemplateItem[];
}
