import { z } from "zod";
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
import { validateBranchDistribution } from "@/domain/marketing-packages/services/pricing-calculator";

export const campaignInfoSchema = z.object({
  companyId: z.string().uuid(),
  code: z.string().min(1).max(50),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  campaignTypeId: z.string().uuid().nullable().default(null),
  statusId: z.string().uuid().nullable().default(null),
  sourcePackageTemplateId: z.string().uuid().nullable().default(null),
  vatPercent: z.number().min(0).max(100).default(0),
  startDate: z.string().nullable().default(null),
  endDate: z.string().nullable().default(null),
});

export type CampaignInfoInputDto = z.input<typeof campaignInfoSchema>;

export const campaignAssetSchema = z.object({
  masterAssetId: z.string().uuid(),
  sourcePackageTemplateItemId: z.string().uuid().nullable().default(null),
  quantity: z.number().min(0),
  unit: z.string().min(1),
  duration: z.string().nullable().default(null),
  durationMonths: z.number().min(0).default(0),
  almorshedyCost: z.number().min(0),
  customerPrice: z.number().min(0),
  discount: z.number().min(0),
  vatPercent: z.number().min(0).max(100),
  sortOrder: z.number().int().min(0).default(0),
});

export type CampaignAssetInputDto = z.input<typeof campaignAssetSchema>;

export async function listCampaigns(
  repo: CampaignRepository,
  params: ListCampaignsParams = {}
): Promise<Campaign[]> {
  return repo.list(params);
}

export async function getCampaign(
  repo: CampaignRepository,
  id: string
): Promise<Campaign | null> {
  return repo.getById(id);
}

export async function createCampaign(
  repo: CampaignRepository,
  input: CampaignInfoInputDto,
  createdBy: string | null
): Promise<Campaign> {
  const data = campaignInfoSchema.parse(input);

  const existing = await repo.getByCode(data.code);
  if (existing) {
    throw new Error(`Campaign code "${data.code}" already exists`);
  }

  return repo.create(data as CampaignInfoInput, createdBy);
}

/**
 * Create a campaign for a company and clone a package template's items into
 * it. The template is a reusable definition and is never mutated — the
 * campaign works entirely on the cloned copy.
 */
export async function createCampaignFromTemplate(
  repo: CampaignRepository,
  input: CampaignInfoInputDto,
  packageTemplateId: string,
  createdBy: string | null
): Promise<Campaign> {
  const campaign = await createCampaign(
    repo,
    { ...input, sourcePackageTemplateId: packageTemplateId },
    createdBy
  );
  return repo.cloneFromTemplate(campaign.id, packageTemplateId);
}

export async function updateCampaignInfo(
  repo: CampaignRepository,
  id: string,
  input: Partial<CampaignInfoInputDto>
): Promise<Campaign> {
  const data = campaignInfoSchema.partial().parse(input);
  return repo.updateInfo(id, data as Partial<CampaignInfoInput>);
}

export async function deleteCampaign(
  repo: CampaignRepository,
  id: string
): Promise<void> {
  return repo.delete(id);
}

export async function addCampaignAsset(
  repo: CampaignRepository,
  campaignId: string,
  input: CampaignAssetInputDto
): Promise<CampaignAsset> {
  const data = campaignAssetSchema.parse(input);
  return repo.addAsset(campaignId, data as CampaignAssetInput);
}

export async function updateCampaignAsset(
  repo: CampaignRepository,
  assetId: string,
  input: Partial<CampaignAssetInputDto>
): Promise<CampaignAsset> {
  const data = campaignAssetSchema.partial().parse(input);
  return repo.updateAsset(assetId, data as Partial<CampaignAssetInput>);
}

export async function removeCampaignAsset(
  repo: CampaignRepository,
  assetId: string
): Promise<void> {
  return repo.removeAsset(assetId);
}

export async function setCampaignAssetBranches(
  repo: CampaignRepository,
  assetId: string,
  assetQuantity: number,
  allocations: Omit<BranchAllocationEntry, "id">[]
): Promise<BranchAllocationEntry[]> {
  const result = validateBranchDistribution(
    assetQuantity,
    allocations.map((a) => ({ branchId: a.branchId, quantity: a.quantity }))
  );
  if (result.isOverAllocated) {
    throw new Error(
      `Branch distribution (${result.allocatedQuantity}) exceeds asset quantity (${assetQuantity})`
    );
  }
  return repo.setBranchDistribution(assetId, allocations);
}
