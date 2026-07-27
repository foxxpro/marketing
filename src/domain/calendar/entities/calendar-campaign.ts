// src/domain/calendar/entities/calendar-campaign.ts

import { CAMPAIGN_ASSETS, assetLabel, assetColor } from './campaign-assets';

// A campaign element is now an asset code from the catalog (e.g. "AST-BILLBOARD").
// Kept as a plain string so the catalog can grow without touching this type.
export type CampaignElement = string;

// Derived from the asset catalog — keeps existing consumers working while the
// single source of truth lives in campaign-assets.ts.
export const CAMPAIGN_ELEMENT_LABELS: Record<string, string> = Object.fromEntries(
  CAMPAIGN_ASSETS.map((a) => [a.code, a.name]),
);

export const CAMPAIGN_ELEMENT_COLORS: Record<string, string> = Object.fromEntries(
  CAMPAIGN_ASSETS.map((a) => [a.code, assetColor(a.code)]),
);

// Re-export helpers so callers can import from the entity module too.
export { assetLabel, assetColor };

export interface CalendarCampaign {
  id: string;
  title: string;
  startDate: string;   // ISO date YYYY-MM-DD
  endDate: string;
  elements: CampaignElement[];
  description: string | null;
  colorCode: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CreateCalendarCampaignInput = Omit<
  CalendarCampaign,
  'id' | 'createdAt' | 'updatedAt'
>;

export type UpdateCalendarCampaignInput = Partial<CreateCalendarCampaignInput>;
