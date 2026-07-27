'use server';

// src/actions/calendar/campaigns.ts
// Server actions for calendar campaigns management

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { SupabaseCalendarCampaignRepository } from '@/infrastructure/calendar/repositories/supabase-calendar-campaign-repository';
import type {
  CalendarCampaign,
  CreateCalendarCampaignInput,
  UpdateCalendarCampaignInput,
} from '@/domain/calendar/entities/calendar-campaign';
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
  return new SupabaseCalendarCampaignRepository(client);
}

// ── READ ─────────────────────────────────────────────────────
export async function fetchCalendarCampaigns(): Promise<CalendarCampaign[]> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().campaigns;
  }
  const repo = await getRepo();
  return repo.findAll();
}

export async function fetchCalendarCampaignsByRange(
  from: string,
  to: string,
): Promise<CalendarCampaign[]> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().campaigns.filter(
      (c) => c.startDate <= to && c.endDate >= from,
    );
  }
  const repo = await getRepo();
  return repo.findByDateRange(from, to);
}

export async function fetchCalendarCampaignById(
  id: string,
): Promise<CalendarCampaign | null> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().campaigns.find((c) => c.id === id) ?? null;
  }
  const repo = await getRepo();
  return repo.findById(id);
}

// ── CREATE ────────────────────────────────────────────────────
export async function createCalendarCampaign(
  input: Omit<CreateCalendarCampaignInput, 'createdBy'>,
): Promise<{ success: true; data: CalendarCampaign } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const campaign: CalendarCampaign = {
        id: `campaign-${Date.now()}`,
        title: input.title,
        startDate: input.startDate,
        endDate: input.endDate,
        elements: input.elements,
        description: input.description ?? null,
        colorCode: input.colorCode || '#6366F1',
        createdBy: actor.userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.campaigns.push(campaign);
      return { success: true, data: campaign };
    }

    const repo = await getRepo();
    const campaign = await repo.create({ ...input, createdBy: actor.userId });
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: campaign };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// ── UPDATE ────────────────────────────────────────────────────
export async function updateCalendarCampaign(
  id: string,
  input: UpdateCalendarCampaignInput,
): Promise<{ success: true; data: CalendarCampaign } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const idx = db.campaigns.findIndex((c) => c.id === id);
      if (idx === -1) return { success: false, error: 'الحملة غير موجودة' };
      
      const updated = {
        ...db.campaigns[idx],
        ...input,
        updatedAt: new Date().toISOString(),
      };
      db.campaigns[idx] = updated as CalendarCampaign;
      return { success: true, data: updated as CalendarCampaign };
    }

    const repo = await getRepo();
    const campaign = await repo.update(id, input);
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: campaign };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// ── DELETE ────────────────────────────────────────────────────
export async function deleteCalendarCampaign(
  id: string,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      db.campaigns = db.campaigns.filter((c) => c.id !== id);
      // Cascade delete change requests and comments related to this campaign
      db.changeRequests = db.changeRequests.filter((r) => r.campaignId !== id);
      db.comments = db.comments.filter((c) => !(c.entityType === 'campaign' && c.entityId === id));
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
