import { z } from "zod";
import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import {
  ListMasterAssetsParams,
  MasterAssetRepository,
} from "@/domain/marketing-packages/repositories/master-asset-repository";

export const masterAssetInputSchema = z.object({
  code: z.string().min(1).max(50),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  categoryId: z.string().uuid(),
  unitId: z.string().uuid(),
  statusId: z.string().uuid().nullable().default(null),
  assetType: z.enum(["physical", "digital"]).default("physical"),
  defaultCost: z.number().min(0),
  defaultPrice: z.number().min(0),
  isActive: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  mall: z.string().nullable().default(null),
  branchId: z.string().uuid().nullable().default(null),
  floor: z.string().nullable().default(null),
  zone: z.string().nullable().default(null),
  locationCode: z.string().nullable().default(null),
  descriptionAr: z.string().nullable().default(null),
  descriptionEn: z.string().nullable().default(null),
});

export type MasterAssetInput = z.input<typeof masterAssetInputSchema>;

export async function listMasterAssets(
  repo: MasterAssetRepository,
  params: ListMasterAssetsParams = {}
): Promise<MasterAsset[]> {
  return repo.list(params);
}

export async function createMasterAsset(
  repo: MasterAssetRepository,
  input: MasterAssetInput
): Promise<MasterAsset> {
  const data = masterAssetInputSchema.parse(input);

  const existing = await repo.getByCode(data.code);
  if (existing) {
    throw new Error(`Master asset code "${data.code}" already exists`);
  }

  return repo.create({ ...data, images: [] });
}

export async function updateMasterAsset(
  repo: MasterAssetRepository,
  id: string,
  input: Partial<MasterAssetInput>
): Promise<MasterAsset> {
  const data = masterAssetInputSchema.partial().parse(input);

  if (data.code) {
    const existing = await repo.getByCode(data.code);
    if (existing && existing.id !== id) {
      throw new Error(`Master asset code "${data.code}" already exists`);
    }
  }

  return repo.update(id, data);
}

export async function deleteMasterAsset(
  repo: MasterAssetRepository,
  id: string
): Promise<void> {
  return repo.delete(id);
}
