import { LookupType, LookupValue } from "../entities/lookup-value";

export interface ListLookupsParams {
  lookupType?: LookupType;
  domain?: string;
  isActive?: boolean;
}

export type LookupValueInput = Omit<
  LookupValue,
  "id" | "createdAt" | "updatedAt" | "isSystem"
>;

export interface LookupRepository {
  list(params: ListLookupsParams): Promise<LookupValue[]>;
  getById(id: string): Promise<LookupValue | null>;
  create(data: LookupValueInput): Promise<LookupValue>;
  update(id: string, data: Partial<LookupValueInput>): Promise<LookupValue>;
  delete(id: string): Promise<void>;
}
