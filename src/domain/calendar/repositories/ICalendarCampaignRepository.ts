// src/domain/calendar/repositories/ICalendarCampaignRepository.ts
import type {
  CalendarCampaign,
  CreateCalendarCampaignInput,
  UpdateCalendarCampaignInput,
} from '../entities/calendar-campaign';

export interface ICalendarCampaignRepository {
  findAll(): Promise<CalendarCampaign[]>;
  findById(id: string): Promise<CalendarCampaign | null>;
  findByDateRange(from: string, to: string): Promise<CalendarCampaign[]>;
  create(input: CreateCalendarCampaignInput): Promise<CalendarCampaign>;
  update(id: string, input: UpdateCalendarCampaignInput): Promise<CalendarCampaign>;
  delete(id: string): Promise<void>;
}
