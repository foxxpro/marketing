import { Company, CompanyTotals } from "@/domain/companies/entities/company";
import {
  CompanyInput,
  CompanyRepository,
  ListCompaniesParams,
} from "@/domain/companies/repositories/company-repository";
import { getInMemoryDb } from "@/infrastructure/marketing-packages/repositories/in-memory/store";
import { calculateCampaignAssetFinancials } from "@/domain/marketing-packages/services/pricing-calculator";

function computeTotals(companyId: string): CompanyTotals {
  const db = getInMemoryDb();
  const campaigns = db.campaigns.filter((c) => c.companyId === companyId);
  let totalRevenue = 0;
  let totalCost = 0;
  let profit = 0;
  let annualRevenue = 0;

  for (const campaign of campaigns) {
    for (const asset of campaign.assets) {
      const fin = calculateCampaignAssetFinancials(asset, asset.durationMonths);
      totalRevenue += fin.totalRevenue;
      totalCost += fin.totalCost;
      profit += fin.profit;
      annualRevenue += fin.annualRevenue;
    }
  }

  return {
    companyId,
    campaignCount: campaigns.length,
    totalRevenue,
    totalCost,
    profit,
    annualRevenue,
  };
}

export class InMemoryCompanyRepository implements CompanyRepository {
  async list(params: ListCompaniesParams): Promise<Company[]> {
    let result = [...getInMemoryDb().companies];
    if (params.search) {
      const q = params.search.toLowerCase();
      result = result.filter(
        (c) =>
          c.nameEn.toLowerCase().includes(q) ||
          c.nameAr.includes(params.search!) ||
          c.code.toLowerCase().includes(q)
      );
    }
    if (params.categoryId) {
      result = result.filter((c) => c.categoryId === params.categoryId);
    }
    if (params.statusId) {
      result = result.filter((c) => c.statusId === params.statusId);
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

  async getById(id: string): Promise<Company | null> {
    return getInMemoryDb().companies.find((c) => c.id === id) ?? null;
  }

  async getByCode(code: string): Promise<Company | null> {
    return getInMemoryDb().companies.find((c) => c.code === code) ?? null;
  }

  async create(data: CompanyInput, createdBy: string | null): Promise<Company> {
    const now = new Date().toISOString();
    const company: Company = {
      ...data,
      id: crypto.randomUUID(),
      createdBy,
      createdAt: now,
      updatedAt: now,
    };
    getInMemoryDb().companies.push(company);
    return company;
  }

  async update(id: string, data: Partial<CompanyInput>): Promise<Company> {
    const db = getInMemoryDb();
    const index = db.companies.findIndex((c) => c.id === id);
    if (index === -1) throw new Error(`Company ${id} not found`);
    db.companies[index] = {
      ...db.companies[index],
      ...data,
      updatedAt: new Date().toISOString(),
    };
    return db.companies[index];
  }

  async delete(id: string): Promise<void> {
    const db = getInMemoryDb();
    db.companies = db.companies.filter((c) => c.id !== id);
    db.campaigns = db.campaigns.filter((c) => c.companyId !== id);
  }

  async getTotals(companyId: string): Promise<CompanyTotals> {
    return computeTotals(companyId);
  }

  async listAllTotals(): Promise<CompanyTotals[]> {
    return getInMemoryDb().companies.map((c) => computeTotals(c.id));
  }
}
