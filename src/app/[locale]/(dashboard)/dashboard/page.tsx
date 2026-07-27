import { getCompanyRepository } from "@/infrastructure/marketing-packages/repository-factory";
import {
  listCompanies,
  listCompanyTotals,
} from "@/application/companies/use-cases/company-use-cases";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const repo = await getCompanyRepository();
  const [companies, totals] = await Promise.all([
    listCompanies(repo),
    listCompanyTotals(repo),
  ]);

  const totalsById = new Map(totals.map((t) => [t.companyId, t]));
  const rows = companies.map((c) => ({
    id: c.id,
    nameAr: c.nameAr,
    nameEn: c.nameEn,
    totals: totalsById.get(c.id) ?? {
      companyId: c.id,
      campaignCount: 0,
      totalRevenue: 0,
      totalCost: 0,
      profit: 0,
      annualRevenue: 0,
    },
  }));

  return <DashboardView rows={rows} />;
}
