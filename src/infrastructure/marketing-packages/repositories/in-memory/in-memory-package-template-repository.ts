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
import { getInMemoryDb } from "./store";

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class InMemoryPackageTemplateRepository
  implements PackageTemplateRepository
{
  async list(params: ListPackageTemplatesParams): Promise<PackageTemplate[]> {
    const db = getInMemoryDb();
    let result = db.packageTemplates.map(clone);

    if (params.search) {
      const q = params.search.toLowerCase();
      result = result.filter(
        (t) =>
          t.nameEn.toLowerCase().includes(q) ||
          t.nameAr.includes(params.search!) ||
          t.code.toLowerCase().includes(q)
      );
    }
    if (params.status) {
      result = result.filter((t) => t.status === params.status);
    }

    const sortBy = params.sortBy ?? "updatedAt";
    const dir = params.sortDirection === "asc" ? 1 : -1;
    result.sort((a, b) => {
      const av = a[sortBy] ?? "";
      const bv = b[sortBy] ?? "";
      return av < bv ? -dir : av > bv ? dir : 0;
    });

    return result;
  }

  async getById(id: string): Promise<PackageTemplate | null> {
    const found = getInMemoryDb().packageTemplates.find((t) => t.id === id);
    return found ? clone(found) : null;
  }

  async getByCode(code: string): Promise<PackageTemplate | null> {
    const found = getInMemoryDb().packageTemplates.find(
      (t) => t.code === code
    );
    return found ? clone(found) : null;
  }

  async create(
    data: PackageTemplateInfoInput,
    createdBy: string | null
  ): Promise<PackageTemplate> {
    const now = new Date().toISOString();
    const template: PackageTemplate = {
      id: crypto.randomUUID(),
      code: data.code,
      nameAr: data.nameAr,
      nameEn: data.nameEn,
      descriptionAr: data.descriptionAr ?? null,
      descriptionEn: data.descriptionEn ?? null,
      basePrice: data.basePrice,
      vatPercent: data.vatPercent,
      status: data.status,
      createdBy,
      createdAt: now,
      updatedAt: now,
      items: [],
    };
    getInMemoryDb().packageTemplates.push(template);
    return clone(template);
  }

  async updateInfo(
    id: string,
    data: Partial<PackageTemplateInfoInput>
  ): Promise<PackageTemplate> {
    const db = getInMemoryDb();
    const template = db.packageTemplates.find((t) => t.id === id);
    if (!template) throw new Error(`Package template ${id} not found`);
    Object.assign(template, data, { updatedAt: new Date().toISOString() });
    return clone(template);
  }

  async delete(id: string): Promise<void> {
    const db = getInMemoryDb();
    db.packageTemplates = db.packageTemplates.filter((t) => t.id !== id);
  }

  async duplicate(id: string, newCode: string): Promise<PackageTemplate> {
    const source = await this.getById(id);
    if (!source) throw new Error(`Package template ${id} not found`);

    const now = new Date().toISOString();
    const newTemplateId = crypto.randomUUID();
    const copy: PackageTemplate = {
      ...clone(source),
      id: newTemplateId,
      code: newCode,
      status: "draft",
      createdAt: now,
      updatedAt: now,
      items: source.items.map((item) => ({
        ...clone(item),
        id: crypto.randomUUID(),
        packageTemplateId: newTemplateId,
        branches: item.branches.map((b) => ({
          ...b,
          id: crypto.randomUUID(),
        })),
      })),
    };

    getInMemoryDb().packageTemplates.push(copy);
    return clone(copy);
  }

  async addItem(
    packageTemplateId: string,
    item: PackageTemplateItemInput
  ): Promise<PackageTemplateItem> {
    const db = getInMemoryDb();
    const template = db.packageTemplates.find(
      (t) => t.id === packageTemplateId
    );
    if (!template) {
      throw new Error(`Package template ${packageTemplateId} not found`);
    }

    const newItem: PackageTemplateItem = {
      id: crypto.randomUUID(),
      packageTemplateId,
      masterAssetId: item.masterAssetId,
      quantity: item.quantity,
      unit: item.unit,
      duration: item.duration ?? null,
      almorshedyCost: item.almorshedyCost,
      customerPrice: item.customerPrice,
      discount: item.discount,
      vatPercent: item.vatPercent,
      sortOrder: item.sortOrder,
      branches: [],
    };
    template.items.push(newItem);
    template.updatedAt = new Date().toISOString();
    return clone(newItem);
  }

  async updateItem(
    itemId: string,
    item: Partial<PackageTemplateItemInput>
  ): Promise<PackageTemplateItem> {
    const db = getInMemoryDb();
    for (const template of db.packageTemplates) {
      const found = template.items.find((i) => i.id === itemId);
      if (found) {
        Object.assign(found, item);
        template.updatedAt = new Date().toISOString();
        return clone(found);
      }
    }
    throw new Error(`Package template item ${itemId} not found`);
  }

  async removeItem(itemId: string): Promise<void> {
    const db = getInMemoryDb();
    for (const template of db.packageTemplates) {
      const index = template.items.findIndex((i) => i.id === itemId);
      if (index !== -1) {
        template.items.splice(index, 1);
        template.updatedAt = new Date().toISOString();
        return;
      }
    }
  }

  async setBranchDistribution(
    itemId: string,
    allocations: Omit<BranchDistributionEntry, "id">[]
  ): Promise<BranchDistributionEntry[]> {
    const db = getInMemoryDb();
    for (const template of db.packageTemplates) {
      const item = template.items.find((i) => i.id === itemId);
      if (item) {
        item.branches = allocations.map((allocation) => ({
          id: crypto.randomUUID(),
          branchId: allocation.branchId,
          quantity: allocation.quantity,
        }));
        template.updatedAt = new Date().toISOString();
        return clone(item.branches);
      }
    }
    throw new Error(`Package template item ${itemId} not found`);
  }
}
