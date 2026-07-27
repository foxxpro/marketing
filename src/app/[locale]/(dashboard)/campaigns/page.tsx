import {
  getCampaignRepository,
  getCompanyRepository,
  getLookupRepository,
  getPackageTemplateRepository,
} from "@/infrastructure/marketing-packages/repository-factory";
import { listCampaigns } from "@/application/campaigns/use-cases/campaign-use-cases";
import { listCompanies } from "@/application/companies/use-cases/company-use-cases";
import { listPackageTemplates } from "@/application/marketing-packages/use-cases/package-template-use-cases";
import { listLookups } from "@/application/settings/use-cases/lookup-use-cases";
import { CampaignsView } from "@/components/campaigns/campaigns-view";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  const [campaignRepo, companyRepo, templateRepo, lookupRepo] =
    await Promise.all([
      getCampaignRepository(),
      getCompanyRepository(),
      getPackageTemplateRepository(),
      getLookupRepository(),
    ]);

  const [campaigns, companies, templates, lookups] = await Promise.all([
    listCampaigns(campaignRepo),
    listCompanies(companyRepo),
    listPackageTemplates(templateRepo),
    listLookups(lookupRepo),
  ]);

  return (
    <CampaignsView
      campaigns={campaigns}
      companies={companies}
      templates={templates.map((t) => ({
        id: t.id,
        code: t.code,
        nameAr: t.nameAr,
        nameEn: t.nameEn,
      }))}
      lookups={lookups}
    />
  );
}
