import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { localizedName } from "./format";

export function buildLookupMap(
  lookups: LookupValue[]
): Map<string, LookupValue> {
  return new Map(lookups.map((l) => [l.id, l]));
}

export function resolveLookupName(
  map: Map<string, LookupValue>,
  id: string | null | undefined,
  locale: string
): string {
  if (!id) return "";
  const value = map.get(id);
  return value ? localizedName(value, locale) : "";
}

export function lookupsByType(
  lookups: LookupValue[],
  lookupType: LookupValue["lookupType"],
  domain?: string | null
): LookupValue[] {
  return lookups
    .filter(
      (l) =>
        l.lookupType === lookupType &&
        l.isActive &&
        (domain === undefined || l.domain === domain)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
