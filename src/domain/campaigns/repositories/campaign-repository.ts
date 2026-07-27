import {
  BranchAllocationEntry,
  Campaign,
  CampaignAsset,
} from "../entities/campaign";

export interface ListCampaignsParams {
  companyId?: string;
  search?: string;
  statusId?: string;
  sortBy?: "code" | "nameEn" | "createdAt" | "updatedAt";
  sortDirection?: "asc" | "desc";
}

export type CampaignInfoInput = Omit<
  Campaign,
  "id" | "createdAt" | "updatedAt" | "createdBy" | "assets"
>;

export type CampaignAssetInput = Omit<
  CampaignAsset,
  "id" | "campaignId" | "branches"
>;

export interface CampaignRepository {
  list(params: ListCampaignsParams): Promise<Campaign[]>;
  getById(id: string): Promise<Campaign | null>;
  getByCode(code: string): Promise<Campaign | null>;
  create(data: CampaignInfoInput, createdBy: string | null): Promise<Campaign>;
  updateInfo(id: string, data: Partial<CampaignInfoInput>): Promise<Campaign>;
  delete(id: string): Promise<void>;

  /**
   * Clone a package template's items into this campaign as campaign_assets.
   * The source template is never modified.
   */
  cloneFromTemplate(
    campaignId: string,
    packageTemplateId: string
  ): Promise<Campaign>;

  addAsset(campaignId: string, asset: CampaignAssetInput): Promise<CampaignAsset>;
  updateAsset(
    assetId: string,
    asset: Partial<CampaignAssetInput>
  ): Promise<CampaignAsset>;
  removeAsset(assetId: string): Promise<void>;

  setBranchDistribution(
    assetId: string,
    allocations: Omit<BranchAllocationEntry, "id">[]
  ): Promise<BranchAllocationEntry[]>;
}
