import { getPackageTemplateRepository } from "@/infrastructure/marketing-packages/repository-factory";
import { listPackageTemplates } from "@/application/marketing-packages/use-cases/package-template-use-cases";
import { TemplatesView } from "@/components/marketing-packages/templates/templates-view";

export const dynamic = "force-dynamic";

export default async function PackageTemplatesPage() {
  const repo = await getPackageTemplateRepository();
  const templates = await listPackageTemplates(repo);

  return <TemplatesView templates={templates} />;
}
