import { MasterAssetRepository } from "@/domain/marketing-packages/repositories/master-asset-repository";
import { PackageTemplateRepository } from "@/domain/marketing-packages/repositories/package-template-repository";
import { LookupRepository } from "@/domain/settings/repositories/lookup-repository";
import { CompanyRepository } from "@/domain/companies/repositories/company-repository";
import { CampaignRepository } from "@/domain/campaigns/repositories/campaign-repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SupabaseMasterAssetRepository } from "./repositories/supabase-master-asset-repository";
import { SupabasePackageTemplateRepository } from "./repositories/supabase-package-template-repository";
import { InMemoryMasterAssetRepository } from "./repositories/in-memory/in-memory-master-asset-repository";
import { InMemoryPackageTemplateRepository } from "./repositories/in-memory/in-memory-package-template-repository";
import { BranchRecord, getInMemoryDb } from "./repositories/in-memory/store";
import { SupabaseLookupRepository } from "@/infrastructure/settings/repositories/supabase-lookup-repository";
import { InMemoryLookupRepository } from "@/infrastructure/settings/repositories/in-memory-lookup-repository";
import { SupabaseCompanyRepository } from "@/infrastructure/companies/repositories/supabase-company-repository";
import { InMemoryCompanyRepository } from "@/infrastructure/companies/repositories/in-memory-company-repository";
import { SupabaseCampaignRepository } from "@/infrastructure/campaigns/repositories/supabase-campaign-repository";
import { InMemoryCampaignRepository } from "@/infrastructure/campaigns/repositories/in-memory-campaign-repository";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export async function getMasterAssetRepository(): Promise<MasterAssetRepository> {
  if (!isSupabaseConfigured()) {
    return new InMemoryMasterAssetRepository();
  }
  const client = await createSupabaseServerClient();
  return new SupabaseMasterAssetRepository(client);
}

export async function getPackageTemplateRepository(): Promise<PackageTemplateRepository> {
  if (!isSupabaseConfigured()) {
    return new InMemoryPackageTemplateRepository();
  }
  const client = await createSupabaseServerClient();
  return new SupabasePackageTemplateRepository(client);
}

export async function getLookupRepository(): Promise<LookupRepository> {
  if (!isSupabaseConfigured()) {
    return new InMemoryLookupRepository();
  }
  const client = await createSupabaseServerClient();
  return new SupabaseLookupRepository(client);
}

export async function getCompanyRepository(): Promise<CompanyRepository> {
  if (!isSupabaseConfigured()) {
    return new InMemoryCompanyRepository();
  }
  const client = await createSupabaseServerClient();
  return new SupabaseCompanyRepository(client);
}

export async function getCampaignRepository(): Promise<CampaignRepository> {
  if (!isSupabaseConfigured()) {
    return new InMemoryCampaignRepository();
  }
  const client = await createSupabaseServerClient();
  return new SupabaseCampaignRepository(client);
}

export async function listBranches(): Promise<BranchRecord[]> {
  if (!isSupabaseConfigured()) {
    return getInMemoryDb().branches;
  }
  const client = await createSupabaseServerClient();
  const { data, error } = await client
    .from("branches")
    .select("*")
    .eq("is_active", true)
    .order("code");
  if (error) throw error;
  return (
    data as {
      id: string;
      code: string;
      name_ar: string;
      name_en: string;
      is_active: boolean;
    }[]
  ).map((row) => ({
    id: row.id,
    code: row.code,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    isActive: row.is_active,
  }));
}
