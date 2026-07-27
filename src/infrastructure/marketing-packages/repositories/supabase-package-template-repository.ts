import { SupabaseClient } from "@supabase/supabase-js";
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
import {
  BranchRow,
  ItemRow,
  TemplateRow,
  toPackageTemplate,
  toTemplateRow,
} from "../mappers/package-template-mapper";

const SELECT_WITH_ITEMS =
  "*, items:package_template_items(*, branches:package_template_item_branches(*))";

const SORT_COLUMN: Record<string, string> = {
  code: "code",
  nameEn: "name_en",
  basePrice: "base_price",
  createdAt: "created_at",
  updatedAt: "updated_at",
};

function toItemRow(
  data: Partial<PackageTemplateItemInput>
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (data.masterAssetId !== undefined) row.master_asset_id = data.masterAssetId;
  if (data.quantity !== undefined) row.quantity = data.quantity;
  if (data.unit !== undefined) row.unit = data.unit;
  if (data.duration !== undefined) row.duration = data.duration;
  if (data.almorshedyCost !== undefined) row.almorshedy_cost = data.almorshedyCost;
  if (data.customerPrice !== undefined) row.customer_price = data.customerPrice;
  if (data.discount !== undefined) row.discount = data.discount;
  if (data.vatPercent !== undefined) row.vat_percent = data.vatPercent;
  if (data.sortOrder !== undefined) row.sort_order = data.sortOrder;
  return row;
}

function toItemDomain(row: ItemRow): PackageTemplateItem {
  return {
    id: row.id,
    packageTemplateId: row.package_template_id,
    masterAssetId: row.master_asset_id,
    quantity: row.quantity,
    unit: row.unit,
    duration: row.duration,
    almorshedyCost: row.almorshedy_cost,
    customerPrice: row.customer_price,
    discount: row.discount,
    vatPercent: row.vat_percent,
    sortOrder: row.sort_order,
    branches: (row.branches ?? []).map((b: BranchRow) => ({
      id: b.id,
      branchId: b.branch_id,
      quantity: b.quantity,
    })),
  };
}

export class SupabasePackageTemplateRepository
  implements PackageTemplateRepository
{
  constructor(private readonly client: SupabaseClient) {}

  async list(params: ListPackageTemplatesParams): Promise<PackageTemplate[]> {
    let query = this.client.from("package_templates").select(SELECT_WITH_ITEMS);

    if (params.search) {
      query = query.or(
        `name_en.ilike.%${params.search}%,name_ar.ilike.%${params.search}%,code.ilike.%${params.search}%`
      );
    }
    if (params.status) {
      query = query.eq("status", params.status);
    }

    const column = SORT_COLUMN[params.sortBy ?? "updatedAt"];
    query = query.order(column, {
      ascending: params.sortDirection === "asc",
    });

    const { data, error } = await query;
    if (error) throw error;
    return (data as TemplateRow[]).map(toPackageTemplate);
  }

  async getById(id: string): Promise<PackageTemplate | null> {
    const { data, error } = await this.client
      .from("package_templates")
      .select(SELECT_WITH_ITEMS)
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toPackageTemplate(data as TemplateRow) : null;
  }

  async getByCode(code: string): Promise<PackageTemplate | null> {
    const { data, error } = await this.client
      .from("package_templates")
      .select(SELECT_WITH_ITEMS)
      .eq("code", code)
      .maybeSingle();
    if (error) throw error;
    return data ? toPackageTemplate(data as TemplateRow) : null;
  }

  async create(
    data: PackageTemplateInfoInput,
    createdBy: string | null
  ): Promise<PackageTemplate> {
    const { data: row, error } = await this.client
      .from("package_templates")
      .insert({ ...toTemplateRow(data), created_by: createdBy })
      .select(SELECT_WITH_ITEMS)
      .single();
    if (error) throw error;
    return toPackageTemplate(row as TemplateRow);
  }

  async updateInfo(
    id: string,
    data: Partial<PackageTemplateInfoInput>
  ): Promise<PackageTemplate> {
    const { data: row, error } = await this.client
      .from("package_templates")
      .update(toTemplateRow(data))
      .eq("id", id)
      .select(SELECT_WITH_ITEMS)
      .single();
    if (error) throw error;
    return toPackageTemplate(row as TemplateRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client
      .from("package_templates")
      .delete()
      .eq("id", id);
    if (error) throw error;
  }

  /**
   * Deep clone: new template row + independent copies of every item and
   * branch allocation. The source template is never touched.
   */
  async duplicate(id: string, newCode: string): Promise<PackageTemplate> {
    const source = await this.getById(id);
    if (!source) {
      throw new Error(`Package template ${id} not found`);
    }

    const { data: newTemplateRow, error: createError } = await this.client
      .from("package_templates")
      .insert({
        code: newCode,
        name_ar: source.nameAr,
        name_en: source.nameEn,
        description_ar: source.descriptionAr,
        description_en: source.descriptionEn,
        base_price: source.basePrice,
        vat_percent: source.vatPercent,
        status: "draft",
        created_by: source.createdBy,
      })
      .select("*")
      .single();
    if (createError) throw createError;

    const newTemplateId = (newTemplateRow as TemplateRow).id;

    for (const item of source.items) {
      const { data: newItemRow, error: itemError } = await this.client
        .from("package_template_items")
        .insert({
          package_template_id: newTemplateId,
          master_asset_id: item.masterAssetId,
          quantity: item.quantity,
          unit: item.unit,
          duration: item.duration,
          almorshedy_cost: item.almorshedyCost,
          customer_price: item.customerPrice,
          discount: item.discount,
          vat_percent: item.vatPercent,
          sort_order: item.sortOrder,
        })
        .select("*")
        .single();
      if (itemError) throw itemError;

      const newItemId = (newItemRow as ItemRow).id;

      if (item.branches.length > 0) {
        const { error: branchError } = await this.client
          .from("package_template_item_branches")
          .insert(
            item.branches.map((branch) => ({
              package_template_item_id: newItemId,
              branch_id: branch.branchId,
              quantity: branch.quantity,
            }))
          );
        if (branchError) throw branchError;
      }
    }

    const created = await this.getById(newTemplateId);
    if (!created) {
      throw new Error("Failed to load duplicated package template");
    }
    return created;
  }

  async addItem(
    packageTemplateId: string,
    item: PackageTemplateItemInput
  ): Promise<PackageTemplateItem> {
    const { data: row, error } = await this.client
      .from("package_template_items")
      .insert({
        package_template_id: packageTemplateId,
        ...toItemRow(item),
      })
      .select("*, branches:package_template_item_branches(*)")
      .single();
    if (error) throw error;
    return toItemDomain(row as ItemRow);
  }

  async updateItem(
    itemId: string,
    item: Partial<PackageTemplateItemInput>
  ): Promise<PackageTemplateItem> {
    const { data: row, error } = await this.client
      .from("package_template_items")
      .update(toItemRow(item))
      .eq("id", itemId)
      .select("*, branches:package_template_item_branches(*)")
      .single();
    if (error) throw error;
    return toItemDomain(row as ItemRow);
  }

  async removeItem(itemId: string): Promise<void> {
    const { error } = await this.client
      .from("package_template_items")
      .delete()
      .eq("id", itemId);
    if (error) throw error;
  }

  async setBranchDistribution(
    itemId: string,
    allocations: Omit<BranchDistributionEntry, "id">[]
  ): Promise<BranchDistributionEntry[]> {
    const { error: deleteError } = await this.client
      .from("package_template_item_branches")
      .delete()
      .eq("package_template_item_id", itemId);
    if (deleteError) throw deleteError;

    if (allocations.length === 0) {
      return [];
    }

    const { data, error } = await this.client
      .from("package_template_item_branches")
      .insert(
        allocations.map((allocation) => ({
          package_template_item_id: itemId,
          branch_id: allocation.branchId,
          quantity: allocation.quantity,
        }))
      )
      .select("*");
    if (error) throw error;

    return (data as BranchRow[]).map((row) => ({
      id: row.id,
      branchId: row.branch_id,
      quantity: row.quantity,
    }));
  }
}
