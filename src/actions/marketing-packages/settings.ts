"use server";

import { revalidatePath } from "next/cache";
import { getLookupRepository } from "@/infrastructure/marketing-packages/repository-factory";
import {
  LookupInput,
  createLookup,
  deleteLookup,
  updateLookup,
} from "@/application/settings/use-cases/lookup-use-cases";
import { getCurrentActor, requireRole } from "./auth-context";
import { writeAuditLog } from "./audit";
import { getAuditClient } from "./action-deps";

function revalidateSettings() {
  revalidatePath("/[locale]/settings", "page");
}

export async function createLookupAction(input: LookupInput) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin"]);

  const repo = await getLookupRepository();
  const created = await createLookup(repo, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "lookup_value",
    entityId: created.id,
    action: "create",
    actorId: actor.userId,
    after: created,
  });

  revalidateSettings();
  return created;
}

export async function updateLookupAction(
  id: string,
  input: Partial<LookupInput>
) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin"]);

  const repo = await getLookupRepository();
  const before = await repo.getById(id);
  const updated = await updateLookup(repo, id, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "lookup_value",
    entityId: id,
    action: "update",
    actorId: actor.userId,
    before,
    after: updated,
  });

  revalidateSettings();
  return updated;
}

export async function deleteLookupAction(id: string) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin"]);

  const repo = await getLookupRepository();
  const before = await repo.getById(id);
  await deleteLookup(repo, id);

  await writeAuditLog(await getAuditClient(), {
    entityType: "lookup_value",
    entityId: id,
    action: "delete",
    actorId: actor.userId,
    before,
  });

  revalidateSettings();
}
