import { notFound } from "next/navigation";
import {
  getCampaignRepository,
  getCompanyRepository,
  getLookupRepository,
  getMasterAssetRepository,
  listBranches,
} from "@/infrastructure/marketing-packages/repository-factory";
import { getCampaign } from "@/application/campaigns/use-cases/campaign-use-cases";
import { getCompany } from "@/application/companies/use-cases/company-use-cases";
import { listMasterAssets } from "@/application/marketing-packages/use-cases/master-asset-use-cases";
import { listLookups } from "@/application/settings/use-cases/lookup-use-cases";
import { CampaignEditor } from "@/components/campaigns/campaign-editor";

export const dynamic = "force-dynamic";

export default async function CampaignEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [campaignRepo, companyRepo, assetRepo, lookupRepo, branches] =
    await Promise.all([
      getCampaignRepository(),
      getCompanyRepository(),
      getMasterAssetRepository(),
      getLookupRepository(),
      listBranches(),
    ]);

  const campaign = await getCampaign(campaignRepo, id);
  if (!campaign) {
    notFound();
  }

  const [company, assets, lookups] = await Promise.all([
    getCompany(companyRepo, campaign.companyId),
    listMasterAssets(assetRepo, { isActive: true }),
    listLookups(lookupRepo),
  ]);

  return (
    <CampaignEditor
      campaign={campaign}
      company={company}
      assets={assets}
      branches={branches}
      lookups={lookups}
    />
  );
}
