import { z } from "zod";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import {
  ListLookupsParams,
  LookupRepository,
} from "@/domain/settings/repositories/lookup-repository";

export const lookupInputSchema = z.object({
  lookupType: z.enum([
    "asset_category",
    "unit",
    "status",
    "company_category",
    "campaign_type",
    "payment_method",
    "contract_type",
  ]),
  domain: z.string().nullable().default(null),
  code: z.string().min(1).max(50),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export type LookupInput = z.input<typeof lookupInputSchema>;

export async function listLookups(
  repo: LookupRepository,
  params: ListLookupsParams = {}
): Promise<LookupValue[]> {
  return repo.list(params);
}

export async function createLookup(
  repo: LookupRepository,
  input: LookupInput
): Promise<LookupValue> {
  const data = lookupInputSchema.parse(input);
  return repo.create(data);
}

export async function updateLookup(
  repo: LookupRepository,
  id: string,
  input: Partial<LookupInput>
): Promise<LookupValue> {
  const data = lookupInputSchema.partial().parse(input);
  return repo.update(id, data);
}

export async function deleteLookup(
  repo: LookupRepository,
  id: string
): Promise<void> {
  const existing = await repo.getById(id);
  if (existing?.isSystem) {
    throw new Error("System lookup values cannot be deleted");
  }
  return repo.delete(id);
}
