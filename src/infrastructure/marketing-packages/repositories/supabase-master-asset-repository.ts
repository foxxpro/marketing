import { SupabaseClient } from "@supabase/supabase-js";
import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import {
  ListMasterAssetsParams,
  MasterAssetRepository,
} from "@/domain/marketing-packages/repositories/master-asset-repository";
import {
  MasterAssetRow,
  toMasterAsset,
  toMasterAssetRow,
} from "../mappers/master-asset-mapper";

const SELECT_WITH_IMAGES = "*, images:asset_images(*)";

const SORT_COLUMN: Record<string, string> = {
  code: "code",
  nameEn: "name_en",
  createdAt: "created_at",
};

export class SupabaseMasterAssetRepository implements MasterAssetRepository {
  constructor(private readonly client: SupabaseClient) {}

  async list(params: ListMasterAssetsParams): Promise<MasterAsset[]> {
    let query = this.client.from("master_assets").select(SELECT_WITH_IMAGES);

    if (params.search) {
      query = query.or(
        `name_en.ilike.%${params.search}%,name_ar.ilike.%${params.search}%,code.ilike.%${params.search}%`
      );
    }
    if (params.categoryId) {
      query = query.eq("category_id", params.categoryId);
    }
    if (params.statusId) {
      query = query.eq("status_id", params.statusId);
    }
    if (params.assetType) {
      query = query.eq("asset_type", params.assetType);
    }
    if (params.isActive !== undefined) {
      query = query.eq("is_active", params.isActive);
    }

    const column = SORT_COLUMN[params.sortBy ?? "createdAt"];
    query = query.order(column, {
      ascending: params.sortDirection !== "desc",
    });

    const { data, error } = await query;
    if (error) throw error;
    return (data as MasterAssetRow[]).map(toMasterAsset);
  }

  async getById(id: string): Promise<MasterAsset | null> {
    const { data, error } = await this.client
      .from("master_assets")
      .select(SELECT_WITH_IMAGES)
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toMasterAsset(data as MasterAssetRow) : null;
  }

  async getByCode(code: string): Promise<MasterAsset | null> {
    const { data, error } = await this.client
      .from("master_assets")
      .select(SELECT_WITH_IMAGES)
      .eq("code", code)
      .maybeSingle();
    if (error) throw error;
    return data ? toMasterAsset(data as MasterAssetRow) : null;
  }

  async create(
    data: Omit<MasterAsset, "id" | "createdAt" | "updatedAt">
  ): Promise<MasterAsset> {
    const { data: row, error } = await this.client
      .from("master_assets")
      .insert(toMasterAssetRow(data))
      .select(SELECT_WITH_IMAGES)
      .single();
    if (error) throw error;
    return toMasterAsset(row as MasterAssetRow);
  }

  async update(
    id: string,
    data: Partial<Omit<MasterAsset, "id" | "createdAt" | "updatedAt">>
  ): Promise<MasterAsset> {
    const { data: row, error } = await this.client
      .from("master_assets")
      .update(toMasterAssetRow(data))
      .eq("id", id)
      .select(SELECT_WITH_IMAGES)
      .single();
    if (error) throw error;
    return toMasterAsset(row as MasterAssetRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client
      .from("master_assets")
      .delete()
      .eq("id", id);
    if (error) throw error;
  }
}
