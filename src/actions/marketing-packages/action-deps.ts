import { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/infrastructure/marketing-packages/repository-factory";

export async function getAuditClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured()) return null;
  return createSupabaseServerClient();
}
