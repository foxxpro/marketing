import {
  getCompanyRepository,
  getLookupRepository,
} from "@/infrastructure/marketing-packages/repository-factory";
import {
  listCompanies,
  listCompanyTotals,
} from "@/application/companies/use-cases/company-use-cases";
import { listLookups } from "@/application/settings/use-cases/lookup-use-cases";
import { CompaniesView } from "@/components/companies/companies-view";

export const dynamic = "force-dynamic";

export default async function CompaniesPage() {
  const [companyRepo, lookupRepo] = await Promise.all([
    getCompanyRepository(),
    getLookupRepository(),
  ]);
  const [companies, totals, lookups] = await Promise.all([
    listCompanies(companyRepo),
    listCompanyTotals(companyRepo),
    listLookups(lookupRepo),
  ]);

  return (
    <CompaniesView companies={companies} totals={totals} lookups={lookups} />
  );
}
