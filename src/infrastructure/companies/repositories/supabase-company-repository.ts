import { SupabaseClient } from "@supabase/supabase-js";
import { Company, CompanyTotals } from "@/domain/companies/entities/company";
import {
  CompanyInput,
  CompanyRepository,
  ListCompaniesParams,
} from "@/domain/companies/repositories/company-repository";

interface CompanyRow {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  category_id: string | null;
  status_id: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

interface CompanyTotalsRow {
  company_id: string;
  campaign_count: number;
  total_revenue: number;
  total_cost: number;
  profit: number;
  annual_revenue: number;
}

function toCompany(row: CompanyRow): Company {
  return {
    id: row.id,
    code: row.code,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    categoryId: row.category_id,
    statusId: row.status_id,
    contactPerson: row.contact_person,
    email: row.email,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toTotals(row: CompanyTotalsRow): CompanyTotals {
  return {
    companyId: row.company_id,
    campaignCount: row.campaign_count,
    totalRevenue: row.total_revenue,
    totalCost: row.total_cost,
    profit: row.profit,
    annualRevenue: row.annual_revenue,
  };
}

function toRow(data: Partial<CompanyInput>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (data.code !== undefined) row.code = data.code;
  if (data.nameAr !== undefined) row.name_ar = data.nameAr;
  if (data.nameEn !== undefined) row.name_en = data.nameEn;
  if (data.categoryId !== undefined) row.category_id = data.categoryId;
  if (data.statusId !== undefined) row.status_id = data.statusId;
  if (data.contactPerson !== undefined) row.contact_person = data.contactPerson;
  if (data.email !== undefined) row.email = data.email;
  if (data.phone !== undefined) row.phone = data.phone;
  if (data.address !== undefined) row.address = data.address;
  if (data.notes !== undefined) row.notes = data.notes;
  return row;
}

const SORT_COLUMN: Record<string, string> = {
  code: "code",
  nameEn: "name_en",
  createdAt: "created_at",
  updatedAt: "updated_at",
};

export class SupabaseCompanyRepository implements CompanyRepository {
  constructor(private readonly client: SupabaseClient) {}

  async list(params: ListCompaniesParams): Promise<Company[]> {
    let query = this.client.from("companies").select("*");
    if (params.search) {
      query = query.or(
        `name_en.ilike.%${params.search}%,name_ar.ilike.%${params.search}%,code.ilike.%${params.search}%`
      );
    }
    if (params.categoryId) query = query.eq("category_id", params.categoryId);
    if (params.statusId) query = query.eq("status_id", params.statusId);
    query = query.order(SORT_COLUMN[params.sortBy ?? "updatedAt"], {
      ascending: params.sortDirection === "asc",
    });
    const { data, error } = await query;
    if (error) throw error;
    return (data as CompanyRow[]).map(toCompany);
  }

  async getById(id: string): Promise<Company | null> {
    const { data, error } = await this.client
      .from("companies")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toCompany(data as CompanyRow) : null;
  }

  async getByCode(code: string): Promise<Company | null> {
    const { data, error } = await this.client
      .from("companies")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (error) throw error;
    return data ? toCompany(data as CompanyRow) : null;
  }

  async create(data: CompanyInput, createdBy: string | null): Promise<Company> {
    const { data: row, error } = await this.client
      .from("companies")
      .insert({ ...toRow(data), created_by: createdBy })
      .select("*")
      .single();
    if (error) throw error;
    return toCompany(row as CompanyRow);
  }

  async update(id: string, data: Partial<CompanyInput>): Promise<Company> {
    const { data: row, error } = await this.client
      .from("companies")
      .update(toRow(data))
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return toCompany(row as CompanyRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client.from("companies").delete().eq("id", id);
    if (error) throw error;
  }

  async getTotals(companyId: string): Promise<CompanyTotals> {
    const { data, error } = await this.client
      .from("company_totals")
      .select("*")
      .eq("company_id", companyId)
      .maybeSingle();
    if (error) throw error;
    return data
      ? toTotals(data as CompanyTotalsRow)
      : {
          companyId,
          campaignCount: 0,
          totalRevenue: 0,
          totalCost: 0,
          profit: 0,
          annualRevenue: 0,
        };
  }

  async listAllTotals(): Promise<CompanyTotals[]> {
    const { data, error } = await this.client
      .from("company_totals")
      .select("*");
    if (error) throw error;
    return (data as CompanyTotalsRow[]).map(toTotals);
  }
}
