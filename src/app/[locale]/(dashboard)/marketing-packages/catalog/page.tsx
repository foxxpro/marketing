import {
  getLookupRepository,
  getMasterAssetRepository,
} from "@/infrastructure/marketing-packages/repository-factory";
import { listMasterAssets } from "@/application/marketing-packages/use-cases/master-asset-use-cases";
import { listLookups } from "@/application/settings/use-cases/lookup-use-cases";
import { CatalogView } from "@/components/marketing-packages/catalog/catalog-view";

export const dynamic = "force-dynamic";

export default async function MasterAssetsCatalogPage() {
  const [assetRepo, lookupRepo] = await Promise.all([
    getMasterAssetRepository(),
    getLookupRepository(),
  ]);
  const [assets, lookups] = await Promise.all([
    listMasterAssets(assetRepo),
    listLookups(lookupRepo),
  ]);

  return <CatalogView assets={assets} lookups={lookups} />;
}
