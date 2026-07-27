// src/actions/calendar/roles.ts
// Shared synchronous role-checking utilities — NOT a server action file

export type CalendarRole =
  | 'admin'
  | 'sales_manager'
  | 'sales_rep'
  | 'marketing_user'
  | 'financial_manager'
  | 'top_management';

export interface CalendarActor {
  userId: string;
  fullName: string;
  role: CalendarRole;
}

export function requireCalendarRole(
  actor: CalendarActor,
  allowed: CalendarRole[],
): void {
  if (!allowed.includes(actor.role)) {
    throw new Error(
      `ليس لديك الصلاحية لتنفيذ هذه العملية. الأدوار المطلوبة: ${allowed.join('، ')}`,
    );
  }
}
