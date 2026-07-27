"use server";

import { revalidatePath } from "next/cache";
import { getCompanyRepository } from "@/infrastructure/marketing-packages/repository-factory";
import {
  CompanyInputDto,
  createCompany,
  deleteCompany,
  updateCompany,
} from "@/application/companies/use-cases/company-use-cases";
import { getCurrentActor, requireRole } from "./auth-context";
import { writeAuditLog } from "./audit";
import { getAuditClient } from "./action-deps";

function revalidateCompanies() {
  revalidatePath("/[locale]/companies", "page");
  revalidatePath("/[locale]/dashboard", "page");
}

export async function createCompanyAction(input: CompanyInputDto) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager", "sales_rep"]);

  const repo = await getCompanyRepository();
  const created = await createCompany(repo, input, actor.userId);

  await writeAuditLog(await getAuditClient(), {
    entityType: "company",
    entityId: created.id,
    action: "create",
    actorId: actor.userId,
    after: created,
  });

  revalidateCompanies();
  return created;
}

export async function updateCompanyAction(
  id: string,
  input: Partial<CompanyInputDto>
) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager", "sales_rep"]);

  const repo = await getCompanyRepository();
  const before = await repo.getById(id);
  const updated = await updateCompany(repo, id, input);

  await writeAuditLog(await getAuditClient(), {
    entityType: "company",
    entityId: id,
    action: "update",
    actorId: actor.userId,
    before,
    after: updated,
  });

  revalidateCompanies();
  return updated;
}

export async function deleteCompanyAction(id: string) {
  const actor = await getCurrentActor();
  requireRole(actor, ["admin", "sales_manager"]);

  const repo = await getCompanyRepository();
  const before = await repo.getById(id);
  await deleteCompany(repo, id);

  await writeAuditLog(await getAuditClient(), {
    entityType: "company",
    entityId: id,
    action: "delete",
    actorId: actor.userId,
    before,
  });

  revalidateCompanies();
}
