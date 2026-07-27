import { z } from "zod";
import {
  BranchDistributionEntry,
  PackageTemplate,
  PackageTemplateItem,
} from "@/domain/marketing-packages/entities/package-template";
import {
  ListPackageTemplatesParams,
  PackageTemplateInfoInput,
  PackageTemplateItemInput,
  PackageTemplateRepository,
} from "@/domain/marketing-packages/repositories/package-template-repository";
import { validateBranchDistribution } from "@/domain/marketing-packages/services/pricing-calculator";

export const packageTemplateInfoSchema = z.object({
  code: z.string().min(1).max(50),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  descriptionAr: z.string().nullable().optional(),
  descriptionEn: z.string().nullable().optional(),
  basePrice: z.number().min(0),
  vatPercent: z.number().min(0).max(100),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
});

export type PackageTemplateInfoInputDto = z.infer<
  typeof packageTemplateInfoSchema
>;

export const packageTemplateItemSchema = z.object({
  masterAssetId: z.string().uuid(),
  quantity: z.number().min(0),
  unit: z.string().min(1),
  duration: z.string().nullable().optional(),
  almorshedyCost: z.number().min(0),
  customerPrice: z.number().min(0),
  discount: z.number().min(0),
  vatPercent: z.number().min(0).max(100),
  sortOrder: z.number().int().min(0).default(0),
});

export type PackageTemplateItemInputDto = z.infer<
  typeof packageTemplateItemSchema
>;

export async function listPackageTemplates(
  repo: PackageTemplateRepository,
  params: ListPackageTemplatesParams = {}
): Promise<PackageTemplate[]> {
  return repo.list(params);
}

export async function getPackageTemplate(
  repo: PackageTemplateRepository,
  id: string
): Promise<PackageTemplate | null> {
  return repo.getById(id);
}

export async function createPackageTemplate(
  repo: PackageTemplateRepository,
  input: PackageTemplateInfoInputDto,
  createdBy: string | null
): Promise<PackageTemplate> {
  const data = packageTemplateInfoSchema.parse(input);

  const existing = await repo.getByCode(data.code);
  if (existing) {
    throw new Error(`Package template code "${data.code}" already exists`);
  }

  return repo.create(data as PackageTemplateInfoInput, createdBy);
}

export async function updatePackageTemplateInfo(
  repo: PackageTemplateRepository,
  id: string,
  input: Partial<PackageTemplateInfoInputDto>
): Promise<PackageTemplate> {
  const data = packageTemplateInfoSchema.partial().parse(input);

  if (data.code) {
    const existing = await repo.getByCode(data.code);
    if (existing && existing.id !== id) {
      throw new Error(`Package template code "${data.code}" already exists`);
    }
  }

  return repo.updateInfo(id, data as Partial<PackageTemplateInfoInput>);
}

export async function deletePackageTemplate(
  repo: PackageTemplateRepository,
  id: string
): Promise<void> {
  return repo.delete(id);
}

/**
 * Templates are never modified after being used — duplicating always
 * produces a brand new independent template row (new id, new code).
 */
export async function duplicatePackageTemplate(
  repo: PackageTemplateRepository,
  id: string
): Promise<PackageTemplate> {
  const source = await repo.getById(id);
  if (!source) {
    throw new Error(`Package template ${id} not found`);
  }

  let candidateCode = `${source.code}-COPY`;
  let suffix = 1;
  while (await repo.getByCode(candidateCode)) {
    suffix += 1;
    candidateCode = `${source.code}-COPY-${suffix}`;
  }

  return repo.duplicate(id, candidateCode);
}

export async function addPackageTemplateItem(
  repo: PackageTemplateRepository,
  packageTemplateId: string,
  input: PackageTemplateItemInputDto
): Promise<PackageTemplateItem> {
  const data = packageTemplateItemSchema.parse(input);
  return repo.addItem(packageTemplateId, data as PackageTemplateItemInput);
}

export async function updatePackageTemplateItem(
  repo: PackageTemplateRepository,
  itemId: string,
  input: Partial<PackageTemplateItemInputDto>
): Promise<PackageTemplateItem> {
  const data = packageTemplateItemSchema.partial().parse(input);
  return repo.updateItem(itemId, data as Partial<PackageTemplateItemInput>);
}

export async function removePackageTemplateItem(
  repo: PackageTemplateRepository,
  itemId: string
): Promise<void> {
  return repo.removeItem(itemId);
}

export async function setPackageTemplateItemBranches(
  repo: PackageTemplateRepository,
  itemId: string,
  itemQuantity: number,
  allocations: { branchId: string; quantity: number }[]
): Promise<BranchDistributionEntry[]> {
  const result = validateBranchDistribution(itemQuantity, allocations);
  if (result.isOverAllocated) {
    throw new Error(
      `Branch distribution (${result.allocatedQuantity}) exceeds item quantity (${itemQuantity})`
    );
  }

  return repo.setBranchDistribution(itemId, allocations);
}
