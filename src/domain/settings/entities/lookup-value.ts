export type LookupType =
  | "asset_category"
  | "unit"
  | "status"
  | "company_category"
  | "campaign_type"
  | "payment_method"
  | "contract_type";

export type StatusDomain =
  | "asset"
  | "company"
  | "campaign"
  | "contract"
  | "invoice"
  | "payment";

export interface LookupValue {
  id: string;
  lookupType: LookupType;
  domain: string | null;
  code: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}
