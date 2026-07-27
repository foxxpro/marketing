// src/domain/calendar/repositories/ICalendarEventRepository.ts
import type {
  CalendarEvent,
  CreateCalendarEventInput,
} from '../entities/calendar-event';

export interface ICalendarEventRepository {
  findAll(): Promise<CalendarEvent[]>;
  findByDateRange(from: string, to: string): Promise<CalendarEvent[]>;
  create(input: CreateCalendarEventInput): Promise<CalendarEvent>;
  delete(id: string): Promise<void>;
}
