import { SupabaseClient } from "@supabase/supabase-js";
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

const SELECT_WITH_ASSETS =
  "*, assets:campaign_assets(*, branches:asset_branch_distribution(*))";

const SORT_COLUMN: Record<string, string> = {
  code: "code",
  nameEn: "name_en",
  createdAt: "created_at",
  updatedAt: "updated_at",
};

interface BranchRow {
  id: string;
  branch_id: string;
  quantity: number;
  unit_id: string | null;
  start_date: string | null;
  end_date: string | null;
  notes: string | null;
}

interface AssetRow {
  id: string;
  campaign_id: string;
  master_asset_id: string;
  source_package_template_item_id: string | null;
  quantity: number;
  unit: string;
  duration: string | null;
  duration_months: number;
  almorshedy_cost: number;
  customer_price: number;
  discount: number;
  vat_percent: number;
  sort_order: number;
  branches?: BranchRow[] | null;
}

interface CampaignRow {
  id: string;
  company_id: string;
  code: string;
  name_ar: string;
  name_en: string;
  campaign_type_id: string | null;
  status_id: string | null;
  source_package_template_id: string | null;
  vat_percent: number;
  start_date: string | null;
  end_date: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  assets?: AssetRow[] | null;
}

function toBranch(row: BranchRow): BranchAllocationEntry {
  return {
    id: row.id,
    branchId: row.branch_id,
    quantity: row.quantity,
    unitId: row.unit_id,
    startDate: row.start_date,
    endDate: row.end_date,
    notes: row.notes,
  };
}

function toAsset(row: AssetRow): CampaignAsset {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    masterAssetId: row.master_asset_id,
    sourcePackageTemplateItemId: row.source_package_template_item_id,
    quantity: row.quantity,
    unit: row.unit,
    duration: row.duration,
    durationMonths: row.duration_months,
    almorshedyCost: row.almorshedy_cost,
    customerPrice: row.customer_price,
    discount: row.discount,
    vatPercent: row.vat_percent,
    sortOrder: row.sort_order,
    branches: (row.branches ?? []).map(toBranch),
  };
}

function toCampaign(row: CampaignRow): Campaign {
  return {
    id: row.id,
    companyId: row.company_id,
    code: row.code,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    campaignTypeId: row.campaign_type_id,
    statusId: row.status_id,
    sourcePackageTemplateId: row.source_package_template_id,
    vatPercent: row.vat_percent,
    startDate: row.start_date,
    endDate: row.end_date,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    assets: (row.assets ?? [])
      .map(toAsset)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

function toCampaignRow(
  data: Partial<CampaignInfoInput>
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (data.companyId !== undefined) row.company_id = data.companyId;
  if (data.code !== undefined) row.code = data.code;
  if (data.nameAr !== undefined) row.name_ar = data.nameAr;
  if (data.nameEn !== undefined) row.name_en = data.nameEn;
  if (data.campaignTypeId !== undefined)
    row.campaign_type_id = data.campaignTypeId;
  if (data.statusId !== undefined) row.status_id = data.statusId;
  if (data.sourcePackageTemplateId !== undefined)
    row.source_package_template_id = data.sourcePackageTemplateId;
  if (data.vatPercent !== undefined) row.vat_percent = data.vatPercent;
  if (data.startDate !== undefined) row.start_date = data.startDate;
  if (data.endDate !== undefined) row.end_date = data.endDate;
  return row;
}

function toAssetRow(data: Partial<CampaignAssetInput>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (data.masterAssetId !== undefined) row.master_asset_id = data.masterAssetId;
  if (data.sourcePackageTemplateItemId !== undefined)
    row.source_package_template_item_id = data.sourcePackageTemplateItemId;
  if (data.quantity !== undefined) row.quantity = data.quantity;
  if (data.unit !== undefined) row.unit = data.unit;
  if (data.duration !== undefined) row.duration = data.duration;
  if (data.durationMonths !== undefined)
    row.duration_months = data.durationMonths;
  if (data.almorshedyCost !== undefined)
    row.almorshedy_cost = data.almorshedyCost;
  if (data.customerPrice !== undefined) row.customer_price = data.customerPrice;
  if (data.discount !== undefined) row.discount = data.discount;
  if (data.vatPercent !== undefined) row.vat_percent = data.vatPercent;
  if (data.sortOrder !== undefined) row.sort_order = data.sortOrder;
  return row;
}

export class SupabaseCampaignRepository implements CampaignRepository {
  constructor(private readonly client: SupabaseClient) {}

  async list(params: ListCampaignsParams): Promise<Campaign[]> {
    let query = this.client.from("campaigns").select(SELECT_WITH_ASSETS);
    if (params.companyId) query = query.eq("company_id", params.companyId);
    if (params.statusId) query = query.eq("status_id", params.statusId);
    if (params.search) {
      query = query.or(
        `name_en.ilike.%${params.search}%,name_ar.ilike.%${params.search}%,code.ilike.%${params.search}%`
      );
    }
    query = query.order(SORT_COLUMN[params.sortBy ?? "updatedAt"], {
      ascending: params.sortDirection === "asc",
    });
    const { data, error } = await query;
    if (error) throw error;
    return (data as CampaignRow[]).map(toCampaign);
  }

  async getById(id: string): Promise<Campaign | null> {
    const { data, error } = await this.client
      .from("campaigns")
      .select(SELECT_WITH_ASSETS)
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toCampaign(data as CampaignRow) : null;
  }

  async getByCode(code: string): Promise<Campaign | null> {
    const { data, error } = await this.client
      .from("campaigns")
      .select(SELECT_WITH_ASSETS)
      .eq("code", code)
      .maybeSingle();
    if (error) throw error;
    return data ? toCampaign(data as CampaignRow) : null;
  }

  async create(
    data: CampaignInfoInput,
    createdBy: string | null
  ): Promise<Campaign> {
    const { data: row, error } = await this.client
      .from("campaigns")
      .insert({ ...toCampaignRow(data), created_by: createdBy })
      .select(SELECT_WITH_ASSETS)
      .single();
    if (error) throw error;
    return toCampaign(row as CampaignRow);
  }

  async updateInfo(
    id: string,
    data: Partial<CampaignInfoInput>
  ): Promise<Campaign> {
    const { data: row, error } = await this.client
      .from("campaigns")
      .update(toCampaignRow(data))
      .eq("id", id)
      .select(SELECT_WITH_ASSETS)
      .single();
    if (error) throw error;
    return toCampaign(row as CampaignRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client.from("campaigns").delete().eq("id", id);
    if (error) throw error;
  }

  async cloneFromTemplate(
    campaignId: string,
    packageTemplateId: string
  ): Promise<Campaign> {
    const { data: templateItems, error: itemsError } = await this.client
      .from("package_template_items")
      .select("*, branches:package_template_item_branches(*)")
      .eq("package_template_id", packageTemplateId);
    if (itemsError) throw itemsError;

    for (const item of (templateItems ?? []) as Array<
      Record<string, unknown> & {
        branches?: Array<{ branch_id: string; quantity: number }>;
      }
    >) {
      const { data: assetRow, error: assetError } = await this.client
        .from("campaign_assets")
        .insert({
          campaign_id: campaignId,
          master_asset_id: item.master_asset_id,
          source_package_template_item_id: item.id,
          quantity: item.quantity,
          unit: item.unit,
          duration: item.duration,
          duration_months: 0,
          almorshedy_cost: item.almorshedy_cost,
          customer_price: item.customer_price,
          discount: item.discount,
          vat_percent: item.vat_percent,
          sort_order: item.sort_order,
        })
        .select("id")
        .single();
      if (assetError) throw assetError;

      const branches = item.branches ?? [];
      if (branches.length > 0) {
        const { error: branchError } = await this.client
          .from("asset_branch_distribution")
          .insert(
            branches.map((b) => ({
              campaign_asset_id: (assetRow as { id: string }).id,
              branch_id: b.branch_id,
              quantity: b.quantity,
            }))
          );
        if (branchError) throw branchError;
      }
    }

    await this.client
      .from("campaigns")
      .update({ source_package_template_id: packageTemplateId })
      .eq("id", campaignId);

    const campaign = await this.getById(campaignId);
    if (!campaign) throw new Error("Failed to load cloned campaign");
    return campaign;
  }

  async addAsset(
    campaignId: string,
    asset: CampaignAssetInput
  ): Promise<CampaignAsset> {
    const { data: row, error } = await this.client
      .from("campaign_assets")
      .insert({ campaign_id: campaignId, ...toAssetRow(asset) })
      .select("*, branches:asset_branch_distribution(*)")
      .single();
    if (error) throw error;
    return toAsset(row as AssetRow);
  }

  async updateAsset(
    assetId: string,
    asset: Partial<CampaignAssetInput>
  ): Promise<CampaignAsset> {
    const { data: row, error } = await this.client
      .from("campaign_assets")
      .update(toAssetRow(asset))
      .eq("id", assetId)
      .select("*, branches:asset_branch_distribution(*)")
      .single();
    if (error) throw error;
    return toAsset(row as AssetRow);
  }

  async removeAsset(assetId: string): Promise<void> {
    const { error } = await this.client
      .from("campaign_assets")
      .delete()
      .eq("id", assetId);
    if (error) throw error;
  }

  async setBranchDistribution(
    assetId: string,
    allocations: Omit<BranchAllocationEntry, "id">[]
  ): Promise<BranchAllocationEntry[]> {
    const { error: delError } = await this.client
      .from("asset_branch_distribution")
      .delete()
      .eq("campaign_asset_id", assetId);
    if (delError) throw delError;

    if (allocations.length === 0) return [];

    const { data, error } = await this.client
      .from("asset_branch_distribution")
      .insert(
        allocations.map((a) => ({
          campaign_asset_id: assetId,
          branch_id: a.branchId,
          quantity: a.quantity,
          unit_id: a.unitId,
          start_date: a.startDate,
          end_date: a.endDate,
          notes: a.notes,
        }))
      )
      .select("*");
    if (error) throw error;
    return (data as BranchRow[]).map(toBranch);
  }
}
