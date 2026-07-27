'use server';

// src/actions/calendar/auth-context.ts
// Async server-action functions for retrieving the current authenticated actor

import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { CalendarActor, CalendarRole } from './roles';

export type { CalendarActor, CalendarRole };

const DEV_ACTOR: CalendarActor = {
  userId: '00000000-0000-0000-0000-000000000001',
  fullName: 'مدير النظام (تطوير)',
  role: 'admin',
};

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export async function getCalendarActor(): Promise<CalendarActor> {
  if (!isSupabaseConfigured()) return DEV_ACTOR;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error('غير مصرح: يجب تسجيل الدخول أولاً');

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', user.id)
    .single();

  if (error || !profile) throw new Error('لم يتم العثور على ملف المستخدم');

  return {
    userId: user.id,
    fullName: profile.full_name ?? 'مستخدم',
    role: profile.role as CalendarRole,
  };
}
