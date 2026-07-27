import { SupabaseClient } from "@supabase/supabase-js";
import {
  LookupType,
  LookupValue,
} from "@/domain/settings/entities/lookup-value";
import {
  ListLookupsParams,
  LookupRepository,
  LookupValueInput,
} from "@/domain/settings/repositories/lookup-repository";

interface LookupRow {
  id: string;
  lookup_type: string;
  domain: string | null;
  code: string;
  name_ar: string;
  name_en: string;
  sort_order: number;
  is_active: boolean;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

function toLookup(row: LookupRow): LookupValue {
  return {
    id: row.id,
    lookupType: row.lookup_type as LookupType,
    domain: row.domain,
    code: row.code,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    isSystem: row.is_system,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRow(data: Partial<LookupValueInput>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (data.lookupType !== undefined) row.lookup_type = data.lookupType;
  if (data.domain !== undefined) row.domain = data.domain;
  if (data.code !== undefined) row.code = data.code;
  if (data.nameAr !== undefined) row.name_ar = data.nameAr;
  if (data.nameEn !== undefined) row.name_en = data.nameEn;
  if (data.sortOrder !== undefined) row.sort_order = data.sortOrder;
  if (data.isActive !== undefined) row.is_active = data.isActive;
  return row;
}

export class SupabaseLookupRepository implements LookupRepository {
  constructor(private readonly client: SupabaseClient) {}

  async list(params: ListLookupsParams): Promise<LookupValue[]> {
    let query = this.client.from("lookup_values").select("*");
    if (params.lookupType) query = query.eq("lookup_type", params.lookupType);
    if (params.domain !== undefined) query = query.eq("domain", params.domain);
    if (params.isActive !== undefined)
      query = query.eq("is_active", params.isActive);
    query = query.order("sort_order", { ascending: true });
    const { data, error } = await query;
    if (error) throw error;
    return (data as LookupRow[]).map(toLookup);
  }

  async getById(id: string): Promise<LookupValue | null> {
    const { data, error } = await this.client
      .from("lookup_values")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toLookup(data as LookupRow) : null;
  }

  async create(data: LookupValueInput): Promise<LookupValue> {
    const { data: row, error } = await this.client
      .from("lookup_values")
      .insert(toRow(data))
      .select("*")
      .single();
    if (error) throw error;
    return toLookup(row as LookupRow);
  }

  async update(
    id: string,
    data: Partial<LookupValueInput>
  ): Promise<LookupValue> {
    const { data: row, error } = await this.client
      .from("lookup_values")
      .update(toRow(data))
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return toLookup(row as LookupRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client
      .from("lookup_values")
      .delete()
      .eq("id", id);
    if (error) throw error;
  }
}
