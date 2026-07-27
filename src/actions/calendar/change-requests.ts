'use server';

// src/actions/calendar/change-requests.ts
// Server actions for change request approval workflow

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { SupabaseChangeRequestRepository } from '@/infrastructure/calendar/repositories/supabase-change-request-repository';
import type {
  ChangeRequest,
  CreateChangeRequestInput,
  ChangeRequestStatus,
} from '@/domain/calendar/entities/change-request';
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
  return new SupabaseChangeRequestRepository(client);
}

function autoApproveRequest(req: ChangeRequest): ChangeRequest {
  let nextStatus: ChangeRequestStatus = req.status;
  if (req.financeApproved && req.topManagementApproved) {
    nextStatus = 'approved';
  } else if (req.financeApproved || req.topManagementApproved) {
    if (req.status === 'pending' || req.status === 'partial_approval') {
      nextStatus = 'partial_approval';
    }
  } else {
    if (req.status === 'partial_approval' || req.status === 'approved') {
      nextStatus = 'pending';
    }
  }
  return {
    ...req,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchChangeRequests(): Promise<ChangeRequest[]> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().changeRequests;
  }
  const repo = await getRepo();
  return repo.findAll();
}

export async function fetchPendingChangeRequests(): Promise<ChangeRequest[]> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().changeRequests.filter(
      (r) => r.status === 'pending' || r.status === 'partial_approval',
    );
  }
  const repo = await getRepo();
  return repo.findPending();
}

export async function createChangeRequest(
  input: CreateChangeRequestInput,
): Promise<{ success: true; data: ChangeRequest } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin', 'marketing_user']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const campaign = db.campaigns.find((c) => c.id === input.campaignId);
      const newReq: ChangeRequest = {
        id: `req-${Date.now()}`,
        campaignId: input.campaignId,
        submittedBy: actor.userId,
        requestDetails: input.requestDetails,
        adminComment: null,
        financeApproved: false,
        topManagementApproved: false,
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        campaignTitle: campaign?.title || 'حملة تسويقية',
        submittedByName: actor.fullName,
      };
      db.changeRequests.unshift(newReq);
      return { success: true, data: newReq };
    }

    const repo = await getRepo();
    const request = await repo.create(input);
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: request };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function updateAdminComment(
  id: string,
  adminComment: string,
): Promise<{ success: true; data: ChangeRequest } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const idx = db.changeRequests.findIndex((r) => r.id === id);
      if (idx === -1) return { success: false, error: 'الطلب غير موجود' };
      db.changeRequests[idx] = {
        ...db.changeRequests[idx],
        adminComment,
        updatedAt: new Date().toISOString(),
      };
      return { success: true, data: db.changeRequests[idx] };
    }

    const repo = await getRepo();
    const request = await repo.update(id, { adminComment });
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: request };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function toggleFinanceApproval(
  id: string,
  approved: boolean,
): Promise<{ success: true; data: ChangeRequest } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin', 'financial_manager']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const idx = db.changeRequests.findIndex((r) => r.id === id);
      if (idx === -1) return { success: false, error: 'الطلب غير موجود' };
      const updated = {
        ...db.changeRequests[idx],
        financeApproved: approved,
      };
      db.changeRequests[idx] = autoApproveRequest(updated);
      return { success: true, data: db.changeRequests[idx] };
    }

    const repo = await getRepo();
    const request = await repo.update(id, { financeApproved: approved });
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: request };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function toggleTopManagementApproval(
  id: string,
  approved: boolean,
): Promise<{ success: true; data: ChangeRequest } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin', 'top_management']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const idx = db.changeRequests.findIndex((r) => r.id === id);
      if (idx === -1) return { success: false, error: 'الطلب غير موجود' };
      const updated = {
        ...db.changeRequests[idx],
        topManagementApproved: approved,
      };
      db.changeRequests[idx] = autoApproveRequest(updated);
      return { success: true, data: db.changeRequests[idx] };
    }

    const repo = await getRepo();
    const request = await repo.update(id, { topManagementApproved: approved });
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: request };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function rejectChangeRequest(
  id: string,
  adminComment?: string,
): Promise<{ success: true; data: ChangeRequest } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const idx = db.changeRequests.findIndex((r) => r.id === id);
      if (idx === -1) return { success: false, error: 'الطلب غير موجود' };
      db.changeRequests[idx] = {
        ...db.changeRequests[idx],
        status: 'rejected',
        ...(adminComment ? { adminComment } : {}),
        updatedAt: new Date().toISOString(),
      };
      return { success: true, data: db.changeRequests[idx] };
    }

    const repo = await getRepo();
    const request = await repo.update(id, {
      status: 'rejected',
      ...(adminComment ? { adminComment } : {}),
    });
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: request };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteChangeRequest(
  id: string,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    
    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const req = db.changeRequests.find((r) => r.id === id);
      if (!req) return { success: false, error: 'الطلب غير موجود' };
      
      // Admin can delete anything, Marketing User can delete their own requests
      if (actor.role !== 'admin' && req.submittedBy !== actor.userId) {
        return { success: false, error: 'لا تملك الصلاحية لحذف هذا الطلب' };
      }
      
      db.changeRequests = db.changeRequests.filter((r) => r.id !== id);
      // Cascade delete comments related to this request
      db.comments = db.comments.filter((c) => !(c.entityType === 'change_request' && c.entityId === id));
      return { success: true };
    }

    const client = await createSupabaseServerClient();
    const { error } = await client.from('change_requests').delete().eq('id', id);
    if (error) throw new Error(error.message);
    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
