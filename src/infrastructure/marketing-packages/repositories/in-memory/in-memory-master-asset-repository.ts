import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import {
  ListMasterAssetsParams,
  MasterAssetRepository,
} from "@/domain/marketing-packages/repositories/master-asset-repository";
import { getInMemoryDb } from "./store";

export class InMemoryMasterAssetRepository implements MasterAssetRepository {
  async list(params: ListMasterAssetsParams): Promise<MasterAsset[]> {
    const db = getInMemoryDb();
    let result = [...db.masterAssets];

    if (params.search) {
      const q = params.search.toLowerCase();
      result = result.filter(
        (a) =>
          a.nameEn.toLowerCase().includes(q) ||
          a.nameAr.includes(params.search!) ||
          a.code.toLowerCase().includes(q)
      );
    }
    if (params.categoryId) {
      result = result.filter((a) => a.categoryId === params.categoryId);
    }
    if (params.statusId) {
      result = result.filter((a) => a.statusId === params.statusId);
    }
    if (params.assetType) {
      result = result.filter((a) => a.assetType === params.assetType);
    }
    if (params.isActive !== undefined) {
      result = result.filter((a) => a.isActive === params.isActive);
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

  async getById(id: string): Promise<MasterAsset | null> {
    return getInMemoryDb().masterAssets.find((a) => a.id === id) ?? null;
  }

  async getByCode(code: string): Promise<MasterAsset | null> {
    return getInMemoryDb().masterAssets.find((a) => a.code === code) ?? null;
  }

  async create(
    data: Omit<MasterAsset, "id" | "createdAt" | "updatedAt">
  ): Promise<MasterAsset> {
    const now = new Date().toISOString();
    const asset: MasterAsset = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    getInMemoryDb().masterAssets.push(asset);
    return asset;
  }

  async update(
    id: string,
    data: Partial<Omit<MasterAsset, "id" | "createdAt" | "updatedAt">>
  ): Promise<MasterAsset> {
    const db = getInMemoryDb();
    const index = db.masterAssets.findIndex((a) => a.id === id);
    if (index === -1) throw new Error(`Master asset ${id} not found`);
    db.masterAssets[index] = {
      ...db.masterAssets[index],
      ...data,
      updatedAt: new Date().toISOString(),
    };
    return db.masterAssets[index];
  }

  async delete(id: string): Promise<void> {
    const db = getInMemoryDb();
    db.masterAssets = db.masterAssets.filter((a) => a.id !== id);
  }
}
