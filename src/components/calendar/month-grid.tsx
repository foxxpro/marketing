'use client';

// src/components/calendar/month-grid.tsx
// Full month grid with school-season banner, day headers, and day cells

import { useMemo } from 'react';
import type { CalendarEvent } from '@/domain/calendar/entities/calendar-event';
import type { CalendarCampaign } from '@/domain/calendar/entities/calendar-campaign';
import { CalendarDayCell } from './calendar-day-cell';
import { SchoolSeasonBanner } from './school-season-banner';
import {
  ARABIC_MONTHS,
  ARABIC_DAYS_SHORT,
  getDaysInMonth,
  getMonthStartDow,
  getSchoolSeasonsForMonth,
} from './calendar-utils';

interface Props {
  year: number;
  month: number;  // 0-indexed
  events: CalendarEvent[];
  campaigns: CalendarCampaign[];
  onDayClick: (dateStr: string) => void;
}

// RTL order: Sun(0) Mon(1) Tue(2) Wed(3) Thu(4) Fri(5) Sat(6)
// In the Arabic week view, we keep the same Western Sunday-Saturday order
// but display Fri/Sat at the right side (they are indices 5 and 6).
// We'll use the natural getDay() order: Sun=col0 … Sat=col6.
const DOW_LABELS = ARABIC_DAYS_SHORT; // ['أح','إث','ثل','أر','خم','جم','سب']

export function MonthGrid({ year, month, events, campaigns, onDayClick }: Props) {
  const days = useMemo(() => getDaysInMonth(year, month), [year, month]);
  const startDow = useMemo(() => getMonthStartDow(year, month), [year, month]);
  const schoolSeasons = useMemo(
    () => getSchoolSeasonsForMonth(year, month, events),
    [year, month, events],
  );

  // Build grid cells: leading empty slots + real days
  const cells: (string | null)[] = [
    ...Array<null>(startDow).fill(null),
    ...days,
  ];

  // Fill trailing nulls to complete last week row
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      {/* Month Header */}
      <div className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-indigo-700 px-4 py-3">
        <h3 className="text-base font-bold text-white tracking-wide">
          {ARABIC_MONTHS[month]} {year}
        </h3>
        <span className="text-xs text-indigo-200 font-medium">
          {days.length} يوم
        </span>
      </div>

      {/* School Season Banner */}
      {schoolSeasons.length > 0 && (
        <div className="px-3 pt-2">
          <SchoolSeasonBanner seasons={schoolSeasons} />
        </div>
      )}

      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50">
        {DOW_LABELS.map((label, i) => (
          <div
            key={i}
            className={`py-2 text-center text-[11px] font-semibold uppercase tracking-wide ${
              i === 5 || i === 6
                ? 'text-gray-400' // Fri/Sat are muted
                : 'text-gray-600'
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      {/* Day cells grid */}
      <div className="grid grid-cols-7 gap-px p-2 bg-gray-100">
        {cells.map((dateStr, idx) =>
          dateStr ? (
            <CalendarDayCell
              key={dateStr}
              dateStr={dateStr}
              events={events}
              campaigns={campaigns}
              isCurrentMonth={true}
              onClick={onDayClick}
            />
          ) : (
            <div key={`empty-${idx}`} className="min-h-[80px] bg-white/60 rounded-md" />
          ),
        )}
      </div>
    </div>
  );
}
