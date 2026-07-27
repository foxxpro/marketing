// src/app/[locale]/(standalone)/calendar-app/page.tsx
// Standalone entry point for the Marketing Campaign Calendar.
// Lives OUTSIDE the (dashboard) group, so it renders full-screen
// without the AME ERP sidebar/topbar — a self-contained app on its own link.

import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchCalendarCampaigns } from '@/actions/calendar/campaigns';
import { fetchCalendarEvents } from '@/actions/calendar/events';
import { fetchChangeRequests } from '@/actions/calendar/change-requests';
import { getCalendarActor } from '@/actions/calendar/auth-context';
import { MarketingCalendar } from '@/components/calendar/marketing-calendar';

export const metadata = {
  title: 'تقويم الحملات التسويقية 2026-2027',
  description: 'تطبيق مستقل لتخطيط واعتماد حملات التسويق للعامين 2026 و2027',
};

// Disable static rendering — data changes frequently
export const dynamic = 'force-dynamic';

async function CalendarAppContent() {
  // Run all fetches concurrently
  const [campaigns, events, requests, actor] = await Promise.all([
    fetchCalendarCampaigns(),
    fetchCalendarEvents(),
    fetchChangeRequests(),
    getCalendarActor(),
  ]);

  const authEnabled = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  return (
    <MarketingCalendar
      initialCampaigns={campaigns}
      initialEvents={events}
      initialRequests={requests}
      userRole={actor.role}
      userName={actor.fullName}
      authEnabled={authEnabled}
    />
  );
}

export default function CalendarAppPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center min-h-screen" dir="rtl">
          <div className="flex flex-col items-center gap-3 text-indigo-600">
            <Loader2 className="size-10 animate-spin" />
            <p className="text-sm font-medium text-gray-600">
              جارٍ تحميل التقويم...
            </p>
          </div>
        </div>
      }
    >
      <CalendarAppContent />
    </Suspense>
  );
}
