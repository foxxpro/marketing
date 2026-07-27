"use server";

import { revalidatePath } from "next/cache";
import { getMasterAssetRepository } from "@/infrastructure/marketing-packages/repository-factory";
import {
  MasterAssetInput,
  createMasterAsset,
  deleteMasterAsset,
  updateMasterAsset,
} from "@/application/marketing-packages/use-cases/master-asset-use-cases";
import { getCurrentActor, requireRole } from "./auth-context";
import { writeAuditLog } from "./audit";
import { getAuditClient } from "./action-deps";

function revalidateCatalog() {
  revalidatePath("/[locale]/marketing-packages/catalog", "page");
}

export async function createMasterAssetAction(input: MasterAssetInput) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getMasterAssetRepository();
  const created = await createMasterAsset(repo, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "master_asset",
    entityId: created.id,
    action: "create",
    actorId: actor.userId,
    after: created,
  });

  revalidateCatalog();
  return created;
}

export async function updateMasterAssetAction(
  id: string,
  input: Partial<MasterAssetInput>
) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getMasterAssetRepository();
  const before = await repo.getById(id);
  const updated = await updateMasterAsset(repo, id, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "master_asset",
    entityId: id,
    action: "update",
    actorId: actor.userId,
    before,
    after: updated,
  });

  revalidateCatalog();
  return updated;
}

export async function deleteMasterAssetAction(id: string) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getMasterAssetRepository();
  const before = await repo.getById(id);
  await deleteMasterAsset(repo, id);

  await writeAuditLog(await getAuditClient(), {
    entityType: "master_asset",
    entityId: id,
    action: "delete",
    actorId: actor.userId,
    before,
  });

  revalidateCatalog();
}
