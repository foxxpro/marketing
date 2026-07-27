import { Company, CompanyTotals } from "../entities/company";

export interface ListCompaniesParams {
  search?: string;
  categoryId?: string;
  statusId?: string;
  sortBy?: "code" | "nameEn" | "createdAt" | "updatedAt";
  sortDirection?: "asc" | "desc";
}

export type CompanyInput = Omit<
  Company,
  "id" | "createdAt" | "updatedAt" | "createdBy"
>;

export interface CompanyRepository {
  list(params: ListCompaniesParams): Promise<Company[]>;
  getById(id: string): Promise<Company | null>;
  getByCode(code: string): Promise<Company | null>;
  create(data: CompanyInput, createdBy: string | null): Promise<Company>;
  update(id: string, data: Partial<CompanyInput>): Promise<Company>;
  delete(id: string): Promise<void>;
  getTotals(companyId: string): Promise<CompanyTotals>;
  listAllTotals(): Promise<CompanyTotals[]>;
}
