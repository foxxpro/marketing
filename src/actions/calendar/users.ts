'use server';

// src/actions/calendar/users.ts
// Server actions for managing user profiles and roles in the system

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { CalendarProfile } from '@/infrastructure/calendar/in-memory-store';
import type { CalendarRole } from './roles';
import { getCalendarActor } from './auth-context';
import { requireCalendarRole } from './roles';
import { getCalendarInMemoryDb } from '@/infrastructure/calendar/in-memory-store';

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export async function fetchProfiles(): Promise<CalendarProfile[]> {
  if (!isSupabaseConfigured()) {
    return getCalendarInMemoryDb().profiles;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);

    return (data as Array<{
      id: string;
      full_name: string | null;
      email?: string | null;
      role: string;
      created_at: string;
    }>).map((row) => ({
      id: row.id,
      fullName: row.full_name ?? 'مستخدم',
      email: row.email ?? `${row.id.substring(0, 8)}@ame-erp.com`, // fallback email
      role: row.role as CalendarRole,
      createdAt: row.created_at,
    }));
  } catch (err) {
    console.error('Error fetching profiles:', err);
    return [];
  }
}

export async function createProfile(input: {
  fullName: string;
  email: string;
  role: CalendarRole;
}): Promise<{ success: true; data: CalendarProfile } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      // Ensure email uniqueness
      if (db.profiles.some((p) => p.email.toLowerCase() === input.email.toLowerCase())) {
        return { success: false, error: 'البريد الإلكتروني مستخدم بالفعل' };
      }
      const newProfile: CalendarProfile = {
        id: `usr-${Date.now()}`,
        fullName: input.fullName,
        email: input.email.toLowerCase(),
        role: input.role,
        createdAt: new Date().toISOString(),
      };
      db.profiles.push(newProfile);
      return { success: true, data: newProfile };
    }

    const supabase = await createSupabaseServerClient();
    
    // In real Supabase, we would normally use Supabase Admin API to create auth.users,
    // but here we can try inserting directly into public.profiles using a random UUID
    // or return a friendly message if RLS / constraints prevent it.
    const newId = crypto.randomUUID();
    const { data, error } = await supabase
      .from('profiles')
      .insert({
        id: newId,
        full_name: input.fullName,
        role: input.role,
      })
      .select('*')
      .single();

    if (error) {
      // If foreign key constraint on auth.users fails, we give a clear message
      if (error.code === '23503') {
        return { 
          success: false, 
          error: 'لا يمكن إضافة مستخدم مباشرة لقاعدة البيانات دون حساب Auth. يرجى استخدام مخزن البيانات المحلي (Offline) لاختبار هذه الميزة.' 
        };
      }
      throw new Error(error.message);
    }

    const profile: CalendarProfile = {
      id: data.id,
      fullName: data.full_name ?? 'مستخدم جديد',
      email: input.email,
      role: data.role as CalendarRole,
      createdAt: data.created_at,
    };

    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: profile };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function updateProfileRole(
  id: string,
  role: CalendarRole,
): Promise<{ success: true; data: CalendarProfile } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      const idx = db.profiles.findIndex((p) => p.id === id);
      if (idx === -1) return { success: false, error: 'المستخدم غير موجود' };
      db.profiles[idx] = {
        ...db.profiles[idx],
        role,
      };
      return { success: true, data: db.profiles[idx] };
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({ role })
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);

    const profile: CalendarProfile = {
      id: data.id,
      fullName: data.full_name ?? 'مستخدم',
      email: `${data.id.substring(0, 8)}@ame-erp.com`,
      role: data.role as CalendarRole,
      createdAt: data.created_at,
    };

    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true, data: profile };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteProfile(
  id: string,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const actor = await getCalendarActor();
    requireCalendarRole(actor, ['admin']);

    if (actor.userId === id) {
      return { success: false, error: 'لا يمكنك حذف حسابك الشخصي' };
    }

    if (!isSupabaseConfigured()) {
      const db = getCalendarInMemoryDb();
      db.profiles = db.profiles.filter((p) => p.id !== id);
      return { success: true };
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from('profiles').delete().eq('id', id);
    if (error) throw new Error(error.message);

    revalidatePath('/[locale]/(dashboard)/calendar', 'page');
    return { success: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
