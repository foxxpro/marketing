export interface BranchAllocationEntry {
  id: string;
  branchId: string;
  quantity: number;
  unitId: string | null;
  startDate: string | null;
  endDate: string | null;
  notes: string | null;
}

export interface CampaignAsset {
  id: string;
  campaignId: string;
  masterAssetId: string;
  sourcePackageTemplateItemId: string | null;
  quantity: number;
  unit: string;
  duration: string | null;
  durationMonths: number;
  almorshedyCost: number;
  customerPrice: number;
  discount: number;
  vatPercent: number;
  sortOrder: number;
  branches: BranchAllocationEntry[];
}

export interface Campaign {
  id: string;
  companyId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  campaignTypeId: string | null;
  statusId: string | null;
  sourcePackageTemplateId: string | null;
  vatPercent: number;
  startDate: string | null;
  endDate: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  assets: CampaignAsset[];
}
