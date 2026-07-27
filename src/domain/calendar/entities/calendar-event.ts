// src/domain/calendar/entities/calendar-event.ts

export type CalendarEventType = 'weekend' | 'official_holiday' | 'school_season';

export const CALENDAR_EVENT_TYPE_LABELS: Record<CalendarEventType, string> = {
  weekend: 'عطلة نهاية الأسبوع',
  official_holiday: 'إجازة رسمية',
  school_season: 'موسم دراسي',
};

export const CALENDAR_EVENT_TYPE_COLORS: Record<CalendarEventType, string> = {
  weekend: '#F3F4F6',
  official_holiday: '#10B981',
  school_season: '#3B82F6',
};

export interface CalendarEvent {
  id: string;
  title: string;
  startDate: string;  // ISO date
  endDate: string;
  eventType: CalendarEventType;
  colorCode: string;
  isSystem: boolean;
  createdAt: string;
}

export type CreateCalendarEventInput = Omit<CalendarEvent, 'id' | 'createdAt'>;
