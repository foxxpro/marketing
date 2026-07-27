"use server";

import { revalidatePath } from "next/cache";
import { getCampaignRepository } from "@/infrastructure/marketing-packages/repository-factory";
import {
  CampaignAssetInputDto,
  CampaignInfoInputDto,
  addCampaignAsset,
  createCampaign,
  createCampaignFromTemplate,
  deleteCampaign,
  removeCampaignAsset,
  setCampaignAssetBranches,
  updateCampaignAsset,
  updateCampaignInfo,
} from "@/application/campaigns/use-cases/campaign-use-cases";
import { BranchAllocationEntry } from "@/domain/campaigns/entities/campaign";
import { getCurrentActor, requireRole } from "./auth-context";
import { writeAuditLog } from "./audit";
import { getAuditClient } from "./action-deps";

const ANY_ROLE = ["admin", "sales_manager", "sales_rep"] as const;

function revalidateCampaign(id?: string) {
  revalidatePath("/[locale]/campaigns", "page");
  if (id) revalidatePath(`/[locale]/campaigns/${id}`, "page");
  revalidatePath("/[locale]/dashboard", "page");
}

export async function createCampaignAction(input: CampaignInfoInputDto) {
  const actor = await getCurrentActor();
  requireRole(actor, [...ANY_ROLE]);

  const repo = await getCampaignRepository();
  const created = await createCampaign(repo, input, actor.userId);

  await writeAuditLog(await getAuditClient(), {
    entityType: "campaign",
    entityId: created.id,
    action: "create",
    actorId: actor.userId,
    after: created,
  });

  revalidateCampaign();
  return created;
}

export async function createCampaignFromTemplateAction(
  input: CampaignInfoInputDto,
  packageTemplateId: string
) {
  const actor = await getCurrentActor();
  requireRole(actor, [...ANY_ROLE]);

  const repo = await getCampaignRepository();
  const created = await createCampaignFromTemplate(
    repo,
    input,
    packageTemplateId,
    actor.userId
  );

  await writeAuditLog(await getAuditClient(), {
    entityType: "campaign",
    entityId: created.id,
    action: "create",
    actorId: actor.userId,
    after: { fromTemplate: packageTemplateId, campaign: created },
  });

  revalidateCampaign();
  return created;
}

export async function updateCampaignInfoAction(
  id: string,
  input: Partial<CampaignInfoInputDto>
) {
  const actor = await getCurrentActor();
  requireRole(actor, [...ANY_ROLE]);

  const repo = await getCampaignRepository();
  const updated = await updateCampaignInfo(repo, id, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "campaign",
    entityId: id,
    action: "update",
    actorId: actor.userId,
    after: updated,
  });

  revalidateCampaign(id);
  return updated;
}

export async function deleteCampaignAction(id: string) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getCampaignRepository();
  await deleteCampaign(repo, id);

  await writeAuditLog(await getAuditClient(), {
    entityType: "campaign",
    entityId: id,
    action: "delete",
    actorId: actor.userId,
  });

  revalidateCampaign();
}

export async function addCampaignAssetAction(
  campaignId: string,
  input: CampaignAssetInputDto
) {
  const actor = await getCurrentActor();
  requireRole(actor, [...ANY_ROLE]);

  const repo = await getCampaignRepository();
  const created = await addCampaignAsset(repo, campaignId, input);

  revalidateCampaign(campaignId);
  return created;
}

export async function updateCampaignAssetAction(
  campaignId: string,
  assetId: string,
  input: Partial<CampaignAssetInputDto>
) {
  const actor = await getCurrentActor();
  requireRole(actor, [...ANY_ROLE]);

  const repo = await getCampaignRepository();
  const updated = await updateCampaignAsset(repo, assetId, input);

  revalidateCampaign(campaignId);
  return updated;
}

export async function removeCampaignAssetAction(
  campaignId: string,
  assetId: string
) {
  const actor = await getCurrentActor();
  requireRole(actor, [...ANY_ROLE]);

  const repo = await getCampaignRepository();
  await removeCampaignAsset(repo, assetId);

  revalidateCampaign(campaignId);
}

export async function setCampaignAssetBranchesAction(
  campaignId: string,
  assetId: string,
  assetQuantity: number,
  allocations: Omit<BranchAllocationEntry, "id">[]
) {
  const actor = await getCurrentActor();
  requireRole(actor, [...ANY_ROLE]);

  const repo = await getCampaignRepository();
  const result = await setCampaignAssetBranches(
    repo,
    assetId,
    assetQuantity,
    allocations
  );

  revalidateCampaign(campaignId);
  return result;
}
