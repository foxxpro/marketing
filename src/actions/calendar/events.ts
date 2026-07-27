'use server';

// src/actions/calendar/events.ts
// Server actions for calendar events (holidays, school seasons)

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { SupabaseCalendarEventRepository } from '@/infrastructure/calendar/repositories/supabase-calendar-event-repository';
import type {
  CalendarEvent,
  CreateCalendarEventInput,
} from '@/domain/calendar/entities/calendar-event';
import { getCalendarActor } from './auth-context';
import { requireCalendarRole } from './roles';
import { getCalendarInMemoryDb } from '@/infrastructure/calendar/in-memory-store';

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

async function getRepo() {
  const client = await createSupabaseServerClient();
  return new SupabaseCalendarEventRepository(client);
}

export async function fetchCalendarEvents(): Promise<CalendarEvent[]> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().events;
  }
  const repo = await getRepo();
  return repo.findAll();
}

export async function fetchCalendarEventsByRange(
  from: string,
  to: string,
): Promise<CalendarEvent[]> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().events.filter(
      (e) => e.startDate <= to && e.endDate >= from,
    );
  }
  const repo = await getRepo();
  return repo.findByDateRange(from, to);
}

export async function createCalendarEvent(
  input: CreateCalendarEventInput,
): Promise<{ success: true; data: CalendarEvent } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const event: CalendarEvent = {
        id: `event-${Date.now()}`,
        title: input.title,
        startDate: input.startDate,
        endDate: input.endDate,
        eventType: input.eventType,
        colorCode: input.colorCode || '#10B981',
        isSystem: input.isSystem ?? false,
        createdAt: new Date().toISOString(),
      };
      db.events.push(event);
      return { success: true, data: event };
    }

    const repo = await getRepo();
    const event = await repo.create(input);
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: event };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteCalendarEvent(
  id: string,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const event = db.events.find((e) => e.id === id);
      if (!event) return { success: false, error: 'الحدث غير موجود' };
      // system events cannot be deleted by non-admins, but let's check
      if (event.isSystem && actor.role !== 'admin') {
        return { success: false, error: 'لا يمكن حذف المناسبات النظامية' };
      }
      db.events = db.events.filter((e) => e.id !== id);
      return { success: true };
    }

    const repo = await getRepo();
    await repo.delete(id);
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
