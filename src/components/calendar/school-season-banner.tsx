'use client';

// src/components/calendar/school-season-banner.tsx
// Blue banner at the top of a month grid indicating active school seasons

import type { CalendarEvent } from '@/domain/calendar/entities/calendar-event';

interface Props {
  seasons: CalendarEvent[];
}

export function SchoolSeasonBanner({ seasons }: Props) {
  if (seasons.length === 0) return null;

  return (
    <div className="flex flex-col gap-0.5 mb-1">
      {seasons.map((season) => (
        <div
          key={season.id}
          className="w-full rounded-sm px-2 py-0.5 text-xs font-medium text-white flex items-center gap-1 truncate"
          style={{ backgroundColor: season.colorCode || '#3B82F6' }}
          title={season.title}
        >
          <span className="inline-block size-1.5 rounded-full bg-white/70 shrink-0" />
          <span className="truncate">{season.title}</span>
        </div>
      ))}
    </div>
  );
}
