import {
  BranchDistributionEntry,
  PackageTemplate,
  PackageTemplateItem,
  PackageTemplateStatus,
} from "../entities/package-template";

export interface ListPackageTemplatesParams {
  search?: string;
  status?: PackageTemplateStatus;
  sortBy?: "code" | "nameEn" | "basePrice" | "createdAt" | "updatedAt";
  sortDirection?: "asc" | "desc";
}

export type PackageTemplateInfoInput = Omit<
  PackageTemplate,
  "id" | "createdAt" | "updatedAt" | "items" | "createdBy"
>;

export type PackageTemplateItemInput = Omit<
  PackageTemplateItem,
  "id" | "packageTemplateId" | "branches"
>;

export interface PackageTemplateRepository {
  list(params: ListPackageTemplatesParams): Promise<PackageTemplate[]>;
  getById(id: string): Promise<PackageTemplate | null>;
  getByCode(code: string): Promise<PackageTemplate | null>;
  create(
    data: PackageTemplateInfoInput,
    createdBy: string | null
  ): Promise<PackageTemplate>;
  updateInfo(
    id: string,
    data: Partial<PackageTemplateInfoInput>
  ): Promise<PackageTemplate>;
  delete(id: string): Promise<void>;
  duplicate(id: string, newCode: string): Promise<PackageTemplate>;

  addItem(
    packageTemplateId: string,
    item: PackageTemplateItemInput
  ): Promise<PackageTemplateItem>;
  updateItem(
    itemId: string,
    item: Partial<PackageTemplateItemInput>
  ): Promise<PackageTemplateItem>;
  removeItem(itemId: string): Promise<void>;

  setBranchDistribution(
    itemId: string,
    allocations: Omit<BranchDistributionEntry, "id">[]
  ): Promise<BranchDistributionEntry[]>;
}
