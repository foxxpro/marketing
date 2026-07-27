import { LookupValue } from "@/domain/settings/entities/lookup-value";
import {
  ListLookupsParams,
  LookupRepository,
  LookupValueInput,
} from "@/domain/settings/repositories/lookup-repository";
import { getInMemoryDb } from "@/infrastructure/marketing-packages/repositories/in-memory/store";

export class InMemoryLookupRepository implements LookupRepository {
  async list(params: ListLookupsParams): Promise<LookupValue[]> {
    let result = [...getInMemoryDb().lookups];
    if (params.lookupType) {
      result = result.filter((l) => l.lookupType === params.lookupType);
    }
    if (params.domain !== undefined) {
      result = result.filter((l) => l.domain === params.domain);
    }
    if (params.isActive !== undefined) {
      result = result.filter((l) => l.isActive === params.isActive);
    }
    return result.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getById(id: string): Promise<LookupValue | null> {
    return getInMemoryDb().lookups.find((l) => l.id === id) ?? null;
  }

  async create(data: LookupValueInput): Promise<LookupValue> {
    const now = new Date().toISOString();
    const value: LookupValue = {
      ...data,
      id: crypto.randomUUID(),
      isSystem: false,
      createdAt: now,
      updatedAt: now,
    };
    getInMemoryDb().lookups.push(value);
    return value;
  }

  async update(
    id: string,
    data: Partial<LookupValueInput>
  ): Promise<LookupValue> {
    const db = getInMemoryDb();
    const index = db.lookups.findIndex((l) => l.id === id);
    if (index === -1) throw new Error(`Lookup ${id} not found`);
    db.lookups[index] = {
      ...db.lookups[index],
      ...data,
      updatedAt: new Date().toISOString(),
    };
    return db.lookups[index];
  }

  async delete(id: string): Promise<void> {
    const db = getInMemoryDb();
    db.lookups = db.lookups.filter((l) => l.id !== id);
  }
}
