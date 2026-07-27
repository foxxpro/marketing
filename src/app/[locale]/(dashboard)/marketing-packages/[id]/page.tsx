import { notFound } from "next/navigation";
import {
  getLookupRepository,
  getMasterAssetRepository,
  getPackageTemplateRepository,
  listBranches,
} from "@/infrastructure/marketing-packages/repository-factory";
import { getPackageTemplate } from "@/application/marketing-packages/use-cases/package-template-use-cases";
import { listMasterAssets } from "@/application/marketing-packages/use-cases/master-asset-use-cases";
import { listLookups } from "@/application/settings/use-cases/lookup-use-cases";
import { TemplateEditor } from "@/components/marketing-packages/templates/template-editor";

export const dynamic = "force-dynamic";

export default async function PackageTemplateEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [templateRepo, assetRepo, lookupRepo, branches] = await Promise.all([
    getPackageTemplateRepository(),
    getMasterAssetRepository(),
    getLookupRepository(),
    listBranches(),
  ]);

  const [template, assets, lookups] = await Promise.all([
    getPackageTemplate(templateRepo, id),
    listMasterAssets(assetRepo, { isActive: true }),
    listLookups(lookupRepo),
  ]);

  if (!template) {
    notFound();
  }

  return (
    <TemplateEditor
      template={template}
      assets={assets}
      branches={branches}
      lookups={lookups}
    />
  );
}
