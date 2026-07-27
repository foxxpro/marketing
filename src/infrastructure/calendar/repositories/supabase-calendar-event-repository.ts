// src/infrastructure/calendar/repositories/supabase-calendar-event-repository.ts
import { SupabaseClient } from '@supabase/supabase-js';
import type {
  CalendarEvent,
  CalendarEventType,
  CreateCalendarEventInput,
} from '@/domain/calendar/entities/calendar-event';
import type { ICalendarEventRepository } from '@/domain/calendar/repositories/ICalendarEventRepository';

interface Row {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
  event_type: string;
  color_code: string;
  is_system: boolean;
  created_at: string;
}

function toEntity(row: Row): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date,
    eventType: row.event_type as CalendarEventType,
    colorCode: row.color_code,
    isSystem: row.is_system,
    createdAt: row.created_at,
  };
}

export class SupabaseCalendarEventRepository implements ICalendarEventRepository {
  constructor(private readonly client: SupabaseClient) {}

  async findAll(): Promise<CalendarEvent[]> {
    const { data, error } = await this.client
      .from('calendar_events')
      .select('*')
      .order('start_date', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toEntity);
  }

  async findByDateRange(from: string, to: string): Promise<CalendarEvent[]> {
    const { data, error } = await this.client
      .from('calendar_events')
      .select('*')
      .lte('start_date', to)
      .gte('end_date', from)
      .order('start_date', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toEntity);
  }

  async create(input: CreateCalendarEventInput): Promise<CalendarEvent> {
    const { data, error } = await this.client
      .from('calendar_events')
      .insert({
        title: input.title,
        start_date: input.startDate,
        end_date: input.endDate,
        event_type: input.eventType,
        color_code: input.colorCode,
        is_system: input.isSystem ?? false,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return toEntity(data as Row);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.client
      .from('calendar_events')
      .delete()
      .eq('id', id)
      .eq('is_system', false); // protect system events
    if (error) throw new Error(error.message);
  }
}
