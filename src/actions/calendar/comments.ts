'use server';

// src/actions/calendar/comments.ts
// Server actions for managing campaign and change request comments

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { CalendarComment, CreateCommentInput } from '@/domain/calendar/entities/calendar-comment';
import { getCalendarActor } from './auth-context';
import { requireCalendarRole } from './roles';
import { getCalendarInMemoryDb } from '@/infrastructure/calendar/in-memory-store';

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export async function fetchComments(
  entityType: 'campaign' | 'change_request',
  entityId: string,
): Promise<CalendarComment[]> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().comments.filter(
      (c) => c.entityType === entityType && c.entityId === entityId,
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('calendar_comments')
      .select('*, profiles(full_name)')
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);

    return (data as Array<{
      id: string;
      entity_type: 'campaign' | 'change_request';
      entity_id: string;
      user_id: string | null;
      comment_text: string;
      created_at: string;
      profiles: { full_name: string | null } | null;
    }>).map((row) => ({
      id: row.id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      userId: row.user_id,
      commentText: row.comment_text,
      createdAt: row.created_at,
      userName: row.profiles?.full_name ?? 'مستخدم',
    }));
  } catch (err) {
    console.error('Error fetching comments:', err);
    return [];
  }
}

export async function createComment(
  input: CreateCommentInput,
): Promise<{ success: true; data: CalendarComment } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    // Allow any roles (admin, marketing_user, financial_manager, top_management)
    requireCalendarRole(actor, ['admin', 'marketing_user', 'financial_manager', 'top_management']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const comment: CalendarComment = {
        id: `comm-${Date.now()}`,
        entityType: input.entityType,
        entityId: input.entityId,
        userId: actor.userId,
        commentText: input.commentText,
        createdAt: new Date().toISOString(),
        userName: actor.fullName,
      };
      db.comments.push(comment);
      return { success: true, data: comment };
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('calendar_comments')
      .insert({
        entity_type: input.entityType,
        entity_id: input.entityId,
        user_id: actor.userId,
        comment_text: input.commentText,
      })
      .select('*, profiles(full_name)')
      .single();

    if (error) throw new Error(error.message);

    const comment: CalendarComment = {
      id: data.id,
      entityType: data.entity_type,
      entityId: data.entity_id,
      userId: data.user_id,
      commentText: data.comment_text,
      createdAt: data.created_at,
      userName: data.profiles?.full_name ?? actor.fullName,
    };

    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: comment };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteComment(
  id: string,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const comment = db.comments.find((c) => c.id === id);
      if (!comment) return { success: false, error: 'التعليق غير موجود' };
      
      // Admin can delete any comment, users can delete their own comments
      if (actor.role !== 'admin' && comment.userId !== actor.userId) {
        return { success: false, error: 'لا تملك الصلاحية لحذف هذا التعليق' };
      }

      db.comments = db.comments.filter((c) => c.id !== id);
      return { success: true };
    }

    const supabase = await createSupabaseServerClient();
    
    // If not admin, check ownership
    if (actor.role !== 'admin') {
      const { data: existing } = await supabase
        .from('calendar_comments')
        .select('user_id')
        .eq('id', id)
        .single();
      
      if (existing && existing.user_id !== actor.userId) {
        return { success: false, error: 'لا تملك الصلاحية لحذف هذا التعليق' };
      }
    }

    const { error } = await supabase.from('calendar_comments').delete().eq('id', id);
    if (error) throw new Error(error.message);

    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
