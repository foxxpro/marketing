export interface Company {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  categoryId: string | null;
  statusId: string | null;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  taxNumber?: string | null;
  commercialRegister?: string | null;
  creditLimit?: number;
  defaultWhtRate?: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Live rollup from the company_totals view (dashboard KPIs). */
export interface CompanyTotals {
  companyId: string;
  campaignCount: number;
  totalRevenue: number;
  totalCost: number;
  profit: number;
  annualRevenue: number;
}
