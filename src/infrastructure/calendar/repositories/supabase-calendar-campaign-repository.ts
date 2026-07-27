// src/infrastructure/calendar/repositories/supabase-calendar-campaign-repository.ts
import { SupabaseClient } from '@supabase/supabase-js';
import type {
  CalendarCampaign,
  CreateCalendarCampaignInput,
  UpdateCalendarCampaignInput,
} from '@/domain/calendar/entities/calendar-campaign';
import type { ICalendarCampaignRepository } from '@/domain/calendar/repositories/ICalendarCampaignRepository';

interface Row {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
  elements: string[];
  description: string | null;
  color_code: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

function toEntity(row: Row): CalendarCampaign {
  return {
    id: row.id,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date,
    elements: (row.elements ?? []) as CalendarCampaign['elements'],
    description: row.description,
    colorCode: row.color_code,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRow(input: CreateCalendarCampaignInput) {
  return {
    title: input.title,
    start_date: input.startDate,
    end_date: input.endDate,
    elements: input.elements,
    description: input.description ?? null,
    color_code: input.colorCode,
    created_by: input.createdBy ?? null,
  };
}

export class SupabaseCalendarCampaignRepository
  implements ICalendarCampaignRepository
{
  constructor(private readonly client: SupabaseClient) {}

  async findAll(): Promise<CalendarCampaign[]> {
    const { data, error } = await this.client
      .from('calendar_campaigns')
      .select('*')
      .order('start_date', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toEntity);
  }

  async findById(id: string): Promise<CalendarCampaign | null> {
    const { data, error } = await this.client
      .from('calendar_campaigns')
      .select('*')
      .eq('id', id)
      .single();
    if (error) return null;
    return toEntity(data as Row);
  }

  async findByDateRange(from: string, to: string): Promise<CalendarCampaign[]> {
    const { data, error } = await this.client
      .from('calendar_campaigns')
      .select('*')
      .lte('start_date', to)
      .gte('end_date', from)
      .order('start_date', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toEntity);
  }

  async create(input: CreateCalendarCampaignInput): Promise<CalendarCampaign> {
    const { data, error } = await this.client
      .from('calendar_campaigns')
      .insert(toRow(input))
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return toEntity(data as Row);
  }

  async update(
    id: string,
    input: UpdateCalendarCampaignInput,
  ): Promise<CalendarCampaign> {
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.startDate !== undefined) patch.start_date = input.startDate;
    if (input.endDate !== undefined) patch.end_date = input.endDate;
    if (input.elements !== undefined) patch.elements = input.elements;
    if (input.description !== undefined) patch.description = input.description;
    if (input.colorCode !== undefined) patch.color_code = input.colorCode;

    const { data, error } = await this.client
      .from('calendar_campaigns')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return toEntity(data as Row);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client
      .from('calendar_campaigns')
      .delete()
      .eq('id', id);
    if (error) throw new Error(error.message);
  }
}
