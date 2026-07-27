'use client';

// src/components/calendar/calendar-event-form-modal.tsx
// Modal for adding non-system calendar events (Admin only)

import { useState } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import type {
  CalendarEventType,
  CreateCalendarEventInput,
} from '@/domain/calendar/entities/calendar-event';
import {
  CALENDAR_EVENT_TYPE_LABELS,
  CALENDAR_EVENT_TYPE_COLORS,
} from '@/domain/calendar/entities/calendar-event';
import { createCalendarEvent } from '@/actions/calendar/events';

const EVENT_TYPES = Object.keys(CALENDAR_EVENT_TYPE_LABELS).filter(
  (t) => t !== 'weekend', // weekends are auto-generated
) as CalendarEventType[];

interface Props {
  onClose: () => void;
  onSaved: () => void;
}

export function CalendarEventFormModal({ onClose, onSaved }: Props) {
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [eventType, setEventType] = useState<CalendarEventType>('official_holiday');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startDate || !endDate) {
      setError('يرجى تعبئة جميع الحقول الإلزامية');
      return;
    }
    if (endDate < startDate) {
      setError('تاريخ الانتهاء لا يمكن أن يكون قبل تاريخ البدء');
      return;
    }

    setLoading(true);
    setError(null);

    const input: CreateCalendarEventInput = {
      title: title.trim(),
      startDate,
      endDate,
      eventType,
      colorCode: CALENDAR_EVENT_TYPE_COLORS[eventType],
      isSystem: false,
    };

    const result = await createCalendarEvent(input);
    setLoading(false);

    if (result.success) {
      onSaved();
    } else {
      setError(result.error);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={onClose} />
      <div
        className="fixed inset-y-0 end-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col"
        dir="rtl"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shrink-0">
          <h2 className="text-lg font-bold">إضافة حدث تقويم</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20">
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Title */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              عنوان الحدث <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="مثال: إجازة رسمية — عيد ميلاد"
              required
            />
          </div>

          {/* Event Type */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              نوع الحدث <span className="text-red-500">*</span>
            </label>
            <div className="flex flex-col gap-2">
              {EVENT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setEventType(type)}
                  className="flex items-center gap-3 rounded-lg border-2 p-3 text-sm font-medium transition-all"
                  style={{
                    borderColor: eventType === type ? CALENDAR_EVENT_TYPE_COLORS[type] : '#E5E7EB',
                    backgroundColor: eventType === type ? `${CALENDAR_EVENT_TYPE_COLORS[type]}15` : 'transparent',
                  }}
                >
                  <span
                    className="size-3 rounded-full shrink-0"
                    style={{ backgroundColor: CALENDAR_EVENT_TYPE_COLORS[type] }}
                  />
                  {CALENDAR_EVENT_TYPE_LABELS[type]}
                  {eventType === type && (
                    <span className="mr-auto text-xs font-bold" style={{ color: CALENDAR_EVENT_TYPE_COLORS[type] }}>
                      ✓ محدد
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                تاريخ البدء <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                min="2026-01-01"
                max="2027-12-31"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                تاريخ الانتهاء <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate || '2026-01-01'}
                max="2027-12-31"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}
        </form>

        <div className="flex items-center gap-3 p-4 border-t bg-gray-50 shrink-0">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-gray-300 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            إلغاء
          </button>
          <button
            onClick={handleSubmit as unknown as React.MouseEventHandler}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {loading ? 'جارٍ الحفظ...' : 'إضافة الحدث'}
          </button>
        </div>
      </div>
    </>
  );
}
