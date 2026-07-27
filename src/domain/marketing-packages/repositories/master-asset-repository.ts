import { MasterAsset } from "../entities/master-asset";

export interface ListMasterAssetsParams {
  search?: string;
  categoryId?: string;
  statusId?: string;
  assetType?: "physical" | "digital";
  isActive?: boolean;
  sortBy?: "code" | "nameEn" | "createdAt";
  sortDirection?: "asc" | "desc";
}

export interface MasterAssetRepository {
  list(params: ListMasterAssetsParams): Promise<MasterAsset[]>;
  getById(id: string): Promise<MasterAsset | null>;
  getByCode(code: string): Promise<MasterAsset | null>;
  create(
    data: Omit<MasterAsset, "id" | "createdAt" | "updatedAt">
  ): Promise<MasterAsset>;
  update(
    id: string,
    data: Partial<Omit<MasterAsset, "id" | "createdAt" | "updatedAt">>
  ): Promise<MasterAsset>;
  delete(id: string): Promise<void>;
}
