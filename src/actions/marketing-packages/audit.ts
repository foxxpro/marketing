import { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/infrastructure/marketing-packages/repository-factory";
import { getInMemoryDb } from "@/infrastructure/marketing-packages/repositories/in-memory/store";

export type AuditAction = "create" | "update" | "delete" | "duplicate";

export async function writeAuditLog(
  client: SupabaseClient | null,
  entry: {
    entityType: string;
    entityId: string;
    action: AuditAction;
    actorId: string;
    before?: unknown;
    after?: unknown;
  }
) {
  if (!isSupabaseConfigured() || !client) {
    getInMemoryDb().auditLogs.push({ ...entry, createdAt: new Date().toISOString() });
    return;
  }

  const { error } = await client.from("audit_logs").insert({
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    action: entry.action,
    actor_id: entry.actorId,
    before: entry.before ?? null,
    after: entry.after ?? null,
  });

  if (error) {
    // Audit logging must never block the primary action from having
    // already succeeded; surface it loudly instead of throwing.
    console.error("Failed to write audit log", error);
  }
}
