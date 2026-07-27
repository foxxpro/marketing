'use client';

// src/components/calendar/calendar-day-cell.tsx
// Single day cell in the calendar grid

import { cn } from '@/lib/utils';
import type { CalendarEvent } from '@/domain/calendar/entities/calendar-event';
import type { CalendarCampaign } from '@/domain/calendar/entities/calendar-campaign';
import { getCampaignsForDay, getHolidaysForDay, isWeekend, parseLocalDate } from './calendar-utils';

interface Props {
  dateStr: string;
  events: CalendarEvent[];
  campaigns: CalendarCampaign[];
  isCurrentMonth: boolean;
  onClick: (dateStr: string) => void;
}

export function CalendarDayCell({
  dateStr,
  events,
  campaigns,
  isCurrentMonth,
  onClick,
}: Props) {
  const dayDate = parseLocalDate(dateStr);
  const dayNum = dayDate.getDate();
  const weekend = isWeekend(dateStr);
  const holidays = getHolidaysForDay(dateStr, events);
  const dayCampaigns = getCampaignsForDay(dateStr, campaigns);
  const isHoliday = holidays.length > 0;
  const today = new Date();
  const isToday =
    dayDate.getDate() === today.getDate() &&
    dayDate.getMonth() === today.getMonth() &&
    dayDate.getFullYear() === today.getFullYear();

  return (
    <button
      onClick={() => onClick(dateStr)}
      className={cn(
        'relative flex flex-col items-start min-h-[80px] p-1 rounded-md text-sm border transition-all cursor-pointer',
        'hover:border-indigo-400 hover:shadow-sm hover:z-10',
        weekend && !isHoliday && 'bg-[#F3F4F6] border-gray-200',
        isHoliday && 'bg-emerald-50 border-emerald-200',
        !weekend && !isHoliday && 'bg-white border-gray-100',
        !isCurrentMonth && 'opacity-30',
        isToday && 'ring-2 ring-indigo-500 ring-offset-1',
      )}
      aria-label={`${dayNum} — ${dayCampaigns.length} حملة`}
    >
      {/* Day number */}
      <span
        className={cn(
          'inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold shrink-0',
          isToday && 'bg-indigo-600 text-white',
          !isToday && isHoliday && 'text-emerald-700',
          !isToday && weekend && !isHoliday && 'text-gray-500',
          !isToday && !isHoliday && !weekend && 'text-gray-800',
        )}
      >
        {dayNum}
      </span>

      {/* Holiday dot */}
      {isHoliday && (
        <div className="flex items-center gap-0.5 mt-0.5 w-full">
          <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="text-[10px] text-emerald-700 truncate leading-tight">
            {holidays[0].title}
          </span>
        </div>
      )}

      {/* Campaign pills — show up to 2 */}
      <div className="flex flex-col gap-0.5 mt-0.5 w-full overflow-hidden">
        {dayCampaigns.slice(0, 2).map((c) => (
          <span
            key={c.id}
            className="w-full truncate rounded-sm px-1 py-px text-[10px] font-medium text-white leading-tight"
            style={{ backgroundColor: c.colorCode }}
            title={c.title}
          >
            {c.title}
          </span>
        ))}
        {dayCampaigns.length > 2 && (
          <span className="text-[10px] text-indigo-600 font-medium">
            +{dayCampaigns.length - 2} أكثر
          </span>
        )}
      </div>
    </button>
  );
}
