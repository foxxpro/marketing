// src/components/calendar/calendar-utils.ts
// Pure utility functions for the marketing calendar

import type { CalendarEvent } from '@/domain/calendar/entities/calendar-event';
import type { CalendarCampaign } from '@/domain/calendar/entities/calendar-campaign';

export const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

export const ARABIC_DAYS_SHORT = ['أح', 'إث', 'ثل', 'أر', 'خم', 'جم', 'سب'];
export const ARABIC_DAYS_LONG = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/**
 * Returns all dates (as YYYY-MM-DD strings) in a given month
 */
export function getDaysInMonth(year: number, month: number): string[] {
  const days: string[] = [];
  const date = new Date(year, month, 1);
  while (date.getMonth() === month) {
    days.push(formatDate(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
}

/**
 * Returns the weekday index (0=Sun … 6=Sat) for the first day of the month
 */
export function getMonthStartDow(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

/**
 * Format a Date as YYYY-MM-DD
 */
export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string safely to a local midnight Date
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Check whether a date string falls on a Friday (5) or Saturday (6)
 */
export function isWeekend(dateStr: string): boolean {
  const d = parseLocalDate(dateStr);
  const dow = d.getDay();
  return dow === 5 || dow === 6;
}

/**
 * Check whether a date falls within an event's range [start, end] inclusive
 */
export function dateInRange(dateStr: string, startStr: string, endStr: string): boolean {
  return dateStr >= startStr && dateStr <= endStr;
}

/**
 * Find all official holiday events that include a given day
 */
export function getHolidaysForDay(
  dateStr: string,
  events: CalendarEvent[],
): CalendarEvent[] {
  return events.filter(
    (e) => e.eventType === 'official_holiday' && dateInRange(dateStr, e.startDate, e.endDate),
  );
}

/**
 * Find all campaigns that span or touch a given day
 */
export function getCampaignsForDay(
  dateStr: string,
  campaigns: CalendarCampaign[],
): CalendarCampaign[] {
  return campaigns.filter((c) => dateInRange(dateStr, c.startDate, c.endDate));
}

/**
 * Get school season events that overlap with a given month range
 */
export function getSchoolSeasonsForMonth(
  year: number,
  month: number,
  events: CalendarEvent[],
): CalendarEvent[] {
  const monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  return events.filter(
    (e) =>
      e.eventType === 'school_season' &&
      e.startDate <= monthEnd &&
      e.endDate >= monthStart,
  );
}

/**
 * Format a date string for Arabic display
 */
export function formatArabicDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  return `${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Return sorted list of [year, month] tuples for 2026-2027
 */
export function getCalendarMonths(): Array<{ year: number; month: number }> {
  const months: Array<{ year: number; month: number }> = [];
  for (let year = 2026; year <= 2027; year++) {
    for (let month = 0; month < 12; month++) {
      months.push({ year, month });
    }
  }
  return months;
}
