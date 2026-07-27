import { z } from "zod";
import { Company, CompanyTotals } from "@/domain/companies/entities/company";
import {
  CompanyRepository,
  ListCompaniesParams,
} from "@/domain/companies/repositories/company-repository";

export const companyInputSchema = z.object({
  code: z.string().min(1).max(50),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  categoryId: z.string().uuid().nullable().default(null),
  statusId: z.string().uuid().nullable().default(null),
  contactPerson: z.string().nullable().default(null),
  email: z.string().email().nullable().default(null),
  phone: z.string().nullable().default(null),
  address: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
});

export type CompanyInputDto = z.input<typeof companyInputSchema>;

export async function listCompanies(
  repo: CompanyRepository,
  params: ListCompaniesParams = {}
): Promise<Company[]> {
  return repo.list(params);
}

export async function getCompany(
  repo: CompanyRepository,
  id: string
): Promise<Company | null> {
  return repo.getById(id);
}

export async function createCompany(
  repo: CompanyRepository,
  input: CompanyInputDto,
  createdBy: string | null
): Promise<Company> {
  const data = companyInputSchema.parse(input);

  const existing = await repo.getByCode(data.code);
  if (existing) {
    throw new Error(`Company code "${data.code}" already exists`);
  }

  return repo.create(data, createdBy);
}

export async function updateCompany(
  repo: CompanyRepository,
  id: string,
  input: Partial<CompanyInputDto>
): Promise<Company> {
  const data = companyInputSchema.partial().parse(input);

  if (data.code) {
    const existing = await repo.getByCode(data.code);
    if (existing && existing.id !== id) {
      throw new Error(`Company code "${data.code}" already exists`);
    }
  }

  return repo.update(id, data);
}

export async function deleteCompany(
  repo: CompanyRepository,
  id: string
): Promise<void> {
  return repo.delete(id);
}

export async function listCompanyTotals(
  repo: CompanyRepository
): Promise<CompanyTotals[]> {
  return repo.listAllTotals();
}
