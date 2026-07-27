import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/infrastructure/marketing-packages/repository-factory";

export type AppRole = "admin" | "sales_manager" | "sales_rep";

export interface CurrentActor {
  userId: string;
  role: AppRole;
}

// Local development without Supabase runs as an admin dev actor so the whole
// module can be exercised end-to-end against the in-memory adapter.
const DEV_ACTOR: CurrentActor = {
  userId: "00000000-0000-0000-0000-000000000000",
  role: "admin",
};

export async function getCurrentActor(): Promise<CurrentActor> {
  if (!isSupabaseConfigured()) {
    return DEV_ACTOR;
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    throw new Error("No profile found for the current user");
  }

  return { userId: user.id, role: profile.role as AppRole };
}

export function requireRole(actor: CurrentActor, allowed: AppRole[]) {
  if (!allowed.includes(actor.role)) {
    throw new Error(
      `This action requires one of the following roles: ${allowed.join(", ")}`
    );
  }
}
