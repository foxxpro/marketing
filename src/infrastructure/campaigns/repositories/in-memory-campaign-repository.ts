import {
  BranchAllocationEntry,
  Campaign,
  CampaignAsset,
} from "@/domain/campaigns/entities/campaign";
import {
  CampaignAssetInput,
  CampaignInfoInput,
  CampaignRepository,
  ListCampaignsParams,
} from "@/domain/campaigns/repositories/campaign-repository";
import { getInMemoryDb } from "@/infrastructure/marketing-packages/repositories/in-memory/store";

function findCampaignOrThrow(id: string): Campaign {
  const campaign = getInMemoryDb().campaigns.find((c) => c.id === id);
  if (!campaign) throw new Error(`Campaign ${id} not found`);
  return campaign;
}

function findAssetOrThrow(assetId: string): {
  campaign: Campaign;
  asset: CampaignAsset;
} {
  for (const campaign of getInMemoryDb().campaigns) {
    const asset = campaign.assets.find((a) => a.id === assetId);
    if (asset) return { campaign, asset };
  }
  throw new Error(`Campaign asset ${assetId} not found`);
}

export class InMemoryCampaignRepository implements CampaignRepository {
  async list(params: ListCampaignsParams): Promise<Campaign[]> {
    let result = [...getInMemoryDb().campaigns];
    if (params.companyId) {
      result = result.filter((c) => c.companyId === params.companyId);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      result = result.filter(
        (c) =>
          c.nameEn.toLowerCase().includes(q) ||
          c.nameAr.includes(params.search!) ||
          c.code.toLowerCase().includes(q)
      );
    }
    if (params.statusId) {
      result = result.filter((c) => c.statusId === params.statusId);
    }
    const sortBy = params.sortBy ?? "createdAt";
    const dir = params.sortDirection === "desc" ? -1 : 1;
    result.sort((a, b) => {
      const av = a[sortBy] ?? "";
      const bv = b[sortBy] ?? "";
      return av < bv ? -dir : av > bv ? dir : 0;
    });
    return result;
  }

  async getById(id: string): Promise<Campaign | null> {
    return getInMemoryDb().campaigns.find((c) => c.id === id) ?? null;
  }

  async getByCode(code: string): Promise<Campaign | null> {
    return getInMemoryDb().campaigns.find((c) => c.code === code) ?? null;
  }

  async create(
    data: CampaignInfoInput,
    createdBy: string | null
  ): Promise<Campaign> {
    const now = new Date().toISOString();
    const campaign: Campaign = {
      ...data,
      id: crypto.randomUUID(),
      createdBy,
      createdAt: now,
      updatedAt: now,
      assets: [],
    };
    getInMemoryDb().campaigns.push(campaign);
    return campaign;
  }

  async updateInfo(
    id: string,
    data: Partial<CampaignInfoInput>
  ): Promise<Campaign> {
    const campaign = findCampaignOrThrow(id);
    Object.assign(campaign, data, { updatedAt: new Date().toISOString() });
    return campaign;
  }

  async delete(id: string): Promise<void> {
    const db = getInMemoryDb();
    db.campaigns = db.campaigns.filter((c) => c.id !== id);
  }

  /**
   * Deep-clone the template's items into the campaign. The template object in
   * the store is never touched — each asset/branch is a fresh copy.
   */
  async cloneFromTemplate(
    campaignId: string,
    packageTemplateId: string
  ): Promise<Campaign> {
    const db = getInMemoryDb();
    const campaign = findCampaignOrThrow(campaignId);
    const template = db.packageTemplates.find(
      (t) => t.id === packageTemplateId
    );
    if (!template) {
      throw new Error(`Package template ${packageTemplateId} not found`);
    }

    campaign.sourcePackageTemplateId = template.id;
    campaign.assets = template.items.map((item) => ({
      id: crypto.randomUUID(),
      campaignId,
      masterAssetId: item.masterAssetId,
      sourcePackageTemplateItemId: item.id,
      quantity: item.quantity,
      unit: item.unit,
      duration: item.duration,
      durationMonths: 0,
      almorshedyCost: item.almorshedyCost,
      customerPrice: item.customerPrice,
      discount: item.discount,
      vatPercent: item.vatPercent,
      sortOrder: item.sortOrder,
      branches: item.branches.map((b) => ({
        id: crypto.randomUUID(),
        branchId: b.branchId,
        quantity: b.quantity,
        unitId: null,
        startDate: null,
        endDate: null,
        notes: null,
      })),
    }));
    campaign.updatedAt = new Date().toISOString();
    return campaign;
  }

  async addAsset(
    campaignId: string,
    asset: CampaignAssetInput
  ): Promise<CampaignAsset> {
    const campaign = findCampaignOrThrow(campaignId);
    const created: CampaignAsset = {
      ...asset,
      id: crypto.randomUUID(),
      campaignId,
      branches: [],
    };
    campaign.assets.push(created);
    return created;
  }

  async updateAsset(
    assetId: string,
    data: Partial<CampaignAssetInput>
  ): Promise<CampaignAsset> {
    const { asset } = findAssetOrThrow(assetId);
    Object.assign(asset, data);
    return asset;
  }

  async removeAsset(assetId: string): Promise<void> {
    const { campaign } = findAssetOrThrow(assetId);
    campaign.assets = campaign.assets.filter((a) => a.id !== assetId);
  }

  async setBranchDistribution(
    assetId: string,
    allocations: Omit<BranchAllocationEntry, "id">[]
  ): Promise<BranchAllocationEntry[]> {
    const { asset } = findAssetOrThrow(assetId);
    asset.branches = allocations.map((a) => ({ ...a, id: crypto.randomUUID() }));
    return asset.branches;
  }
}
