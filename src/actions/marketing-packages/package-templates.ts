"use server";

import { revalidatePath } from "next/cache";
import { getPackageTemplateRepository } from "@/infrastructure/marketing-packages/repository-factory";
import {
  PackageTemplateInfoInputDto,
  PackageTemplateItemInputDto,
  addPackageTemplateItem,
  createPackageTemplate,
  deletePackageTemplate,
  duplicatePackageTemplate,
  removePackageTemplateItem,
  setPackageTemplateItemBranches,
  updatePackageTemplateInfo,
  updatePackageTemplateItem,
} from "@/application/marketing-packages/use-cases/package-template-use-cases";
import { getCurrentActor, requireRole } from "./auth-context";
import { writeAuditLog } from "./audit";
import { getAuditClient } from "./action-deps";

function revalidateTemplates() {
  revalidatePath("/[locale]/marketing-packages", "layout");
}

export async function createPackageTemplateAction(
  input: PackageTemplateInfoInputDto
) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getPackageTemplateRepository();
  const created = await createPackageTemplate(repo, input, actor.userId);

  await writeAuditLog(await getAuditClient(), {
    entityType: "package_template",
    entityId: created.id,
    action: "create",
    actorId: actor.userId,
    after: created,
  });

  revalidateTemplates();
  return created;
}

export async function updatePackageTemplateInfoAction(
  id: string,
  input: Partial<PackageTemplateInfoInputDto>
) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getPackageTemplateRepository();
  const before = await repo.getById(id);
  const updated = await updatePackageTemplateInfo(repo, id, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "package_template",
    entityId: id,
    action: "update",
    actorId: actor.userId,
    before,
    after: updated,
  });

  revalidateTemplates();
  return updated;
}

export async function deletePackageTemplateAction(id: string) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin"]);

  const repo = await getPackageTemplateRepository();
  const before = await repo.getById(id);
  await deletePackageTemplate(repo, id);

  await writeAuditLog(await getAuditClient(), {
    entityType: "package_template",
    entityId: id,
    action: "delete",
    actorId: actor.userId,
    before,
  });

  revalidateTemplates();
}

export async function duplicatePackageTemplateAction(id: string) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getPackageTemplateRepository();
  const created = await duplicatePackageTemplate(repo, id);

  await writeAuditLog(await getAuditClient(), {
    entityType: "package_template",
    entityId: created.id,
    action: "duplicate",
    actorId: actor.userId,
    before: { sourceId: id },
    after: created,
  });

  revalidateTemplates();
  return created;
}

export async function addPackageTemplateItemAction(
  packageTemplateId: string,
  input: PackageTemplateItemInputDto
) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getPackageTemplateRepository();
  const created = await addPackageTemplateItem(repo, packageTemplateId, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "package_template_item",
    entityId: created.id,
    action: "create",
    actorId: actor.userId,
    after: created,
  });

  revalidateTemplates();
  return created;
}

export async function updatePackageTemplateItemAction(
  itemId: string,
  input: Partial<PackageTemplateItemInputDto>
) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getPackageTemplateRepository();
  const updated = await updatePackageTemplateItem(repo, itemId, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "package_template_item",
    entityId: itemId,
    action: "update",
    actorId: actor.userId,
    after: updated,
  });

  revalidateTemplates();
  return updated;
}

export async function removePackageTemplateItemAction(itemId: string) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getPackageTemplateRepository();
  await removePackageTemplateItem(repo, itemId);

  await writeAuditLog(await getAuditClient(), {
    entityType: "package_template_item",
    entityId: itemId,
    action: "delete",
    actorId: actor.userId,
  });

  revalidateTemplates();
}

export async function setPackageTemplateItemBranchesAction(
  itemId: string,
  itemQuantity: number,
  allocations: { branchId: string; quantity: number }[]
) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getPackageTemplateRepository();
  const result = await setPackageTemplateItemBranches(
    repo,
    itemId,
    itemQuantity,
    allocations
  );

  await writeAuditLog(await getAuditClient(), {
    entityType: "package_template_item",
    entityId: itemId,
    action: "update",
    actorId: actor.userId,
    after: { branchAllocations: result },
  });

  revalidateTemplates();
  return result;
}
