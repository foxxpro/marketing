import { getLookupRepository } from "@/infrastructure/marketing-packages/repository-factory";
import { listLookups } from "@/application/settings/use-cases/lookup-use-cases";
import { SettingsView } from "@/components/settings/settings-view";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const repo = await getLookupRepository();
  const lookups = await listLookups(repo);
  return <SettingsView lookups={lookups} />;
}
