'use client';

// src/components/calendar/marketing-calendar.tsx
// Main interactive calendar component — client-side orchestrator

import { useState, useCallback, useTransition } from 'react';
import { useParams } from 'next/navigation';
import { Plus, CalendarDays, RefreshCcw, Loader2, ShieldCheck, UserCheck, Users, CalendarRange, Search, LayoutList, LogOut } from 'lucide-react';
import { signOut } from '@/actions/auth';
import type { CalendarEvent } from '@/domain/calendar/entities/calendar-event';
import type { CalendarCampaign } from '@/domain/calendar/entities/calendar-campaign';
import type { ChangeRequest } from '@/domain/calendar/entities/change-request';
import type { CalendarRole } from '@/actions/calendar/roles';
import { MonthGrid } from './month-grid';
import { DayDetailModal } from './day-detail-modal';
import { CampaignFormModal } from './campaign-form-modal';
import { CalendarEventFormModal } from './calendar-event-form-modal';
import { UserManagementModal } from './user-management-modal';
import { CampaignsManagerModal } from './campaigns-manager-modal';
import { ChangeRequestsDrawer } from './change-requests-drawer';
import { getCalendarMonths } from './calendar-utils';
import { fetchCalendarCampaigns } from '@/actions/calendar/campaigns';
import { fetchCalendarEvents } from '@/actions/calendar/events';
import { fetchChangeRequests } from '@/actions/calendar/change-requests';
import { cn } from '@/lib/utils';

interface Props {
  initialCampaigns: CalendarCampaign[];
  initialEvents: CalendarEvent[];
  initialRequests: ChangeRequest[];
  userRole: CalendarRole;
  userName: string;
  authEnabled?: boolean;
}

const MONTHS = getCalendarMonths(); // 24 months: Jan 2026 → Dec 2027

const ROLES_LIST: Array<{ id: CalendarRole; label: string; desc: string }> = [
  { id: 'admin', label: 'مدير النظام (Admin)', desc: 'صلاحيات كاملة + تعليق الإدارة والرفض والمستخدمين' },
  { id: 'marketing_user', label: 'فريق التسويق (Marketing_User)', desc: 'استعراض + إنشاء طلبات تعديل وتعليقات' },
  { id: 'financial_manager', label: 'المدير المالي (Financial_Manager)', desc: 'استعراض + اعتماد موافقة المدير المالي' },
  { id: 'top_management', label: 'الإدارة العليا (Top_Management)', desc: 'استعراض + اعتماد موافقة الإدارة العليا' },
];

const ROLE_TO_USER_ID: Record<CalendarRole, string> = {
  admin: '00000000-0000-0000-0000-000000000001',
  marketing_user: '00000000-0000-0000-0000-000000000002',
  financial_manager: '00000000-0000-0000-0000-000000000004',
  top_management: '00000000-0000-0000-0000-000000000005',
  sales_manager: '00000000-0000-0000-0000-000000000001',
  sales_rep: '00000000-0000-0000-0000-000000000001',
};

export function MarketingCalendar({
  initialCampaigns,
  initialEvents,
  initialRequests,
  userRole: defaultRole,
  userName: defaultName,
  authEnabled = false,
}: Props) {
  const params = useParams();
  const locale = (params?.locale as string) || 'ar';
  const [currentRole, setCurrentRole] = useState<CalendarRole>(defaultRole || 'admin');
  const [campaigns, setCampaigns] = useState<CalendarCampaign[]>(initialCampaigns);
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);
  const [requests, setRequests] = useState<ChangeRequest[]>(initialRequests);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [showEventForm, setShowEventForm] = useState(false);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [showManager, setShowManager] = useState(false);
  const [managerQuery, setManagerQuery] = useState('');
  const [editingCampaign, setEditingCampaign] = useState<CalendarCampaign | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeYear, setActiveYear] = useState<2026 | 2027>(2026);
  const [isPending, startTransition] = useTransition();

  const pendingCount = requests.filter(
    (r) => r.status === 'pending' || r.status === 'partial_approval',
  ).length;

  const isAdmin = currentRole === 'admin';

  // Refresh campaigns from server
  const refreshCampaigns = useCallback(() => {
    startTransition(async () => {
      try {
        const fresh = await fetchCalendarCampaigns();
        setCampaigns(fresh);
      } catch { /* silent */ }
    });
  }, []);

  // Refresh events from server
  const refreshEvents = useCallback(() => {
    startTransition(async () => {
      try {
        const fresh = await fetchCalendarEvents();
        setEvents(fresh);
      } catch { /* silent */ }
    });
  }, []);

  // Refresh requests from server
  const refreshRequests = useCallback(() => {
    startTransition(async () => {
      try {
        const fresh = await fetchChangeRequests();
        setRequests(fresh);
      } catch { /* silent */ }
    });
  }, []);

  const handleRequestUpdate = (updatedReq: ChangeRequest) => {
    setRequests((prev) =>
      prev.map((r) => (r.id === updatedReq.id ? updatedReq : r)),
    );
  };

  const handleRequestCreate = (newReq: ChangeRequest) => {
    setRequests((prev) => [newReq, ...prev]);
  };

  // Filter months by active year
  const visibleMonths = MONTHS.filter((m) => m.year === activeYear);

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/30 to-slate-50" dir="rtl">
      {/* ── Page Header ─────────────────────────────────────── */}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-200 shadow-sm">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">

          {/* Title block */}
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center size-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-700 text-white shrink-0 shadow-md">
              <CalendarDays className="size-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-gray-900 leading-tight">
                تقويم حملات التسويق المؤسسي (2026-2027)
              </h1>
              <p className="text-xs text-gray-500 font-medium">
                نظام إدارة واعتماد الخطط التسويقية المؤسسية • مرحباً، {defaultName}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* System search box (all roles) — opens the campaigns manager */}
            <div className="relative">
              <Search className="absolute top-1/2 -translate-y-1/2 start-3 size-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                value={managerQuery}
                onChange={(e) => setManagerQuery(e.target.value)}
                onFocus={() => setShowManager(true)}
                placeholder="بحث في الحملات..."
                className="w-44 sm:w-56 rounded-xl border border-gray-200 bg-gray-50 ps-9 pe-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
              />
            </div>

            {/* Manage campaigns (all roles — admin gets full control, others read-only) */}
            <button
              onClick={() => setShowManager(true)}
              className="flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 transition-all"
              title="إدارة الحملات"
            >
              <LayoutList className="size-4 text-indigo-600" />
              إدارة الحملات
            </button>

            {/* Year toggle */}
            <div className="flex rounded-xl border border-gray-200 p-1 bg-gray-50">
              {([2026, 2027] as const).map((yr) => (
                <button
                  key={yr}
                  onClick={() => setActiveYear(yr)}
                  className={cn(
                    'px-4 py-1.5 text-sm font-bold rounded-lg transition-all',
                    activeYear === yr
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100',
                  )}
                >
                  {yr}
                </button>
              ))}
            </div>

            {/* Refresh */}
            <button
              onClick={() => { refreshCampaigns(); refreshRequests(); refreshEvents(); }}
              disabled={isPending}
              className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
              title="تحديث البيانات"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCcw className="size-4" />
              )}
            </button>

            {/* Sign out (only when real auth is enabled) */}
            {authEnabled && (
              <form action={signOut.bind(null, locale)}>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                  title="تسجيل الخروج"
                >
                  <LogOut className="size-4" />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              </form>
            )}

            {/* Admin Management Actions */}
            {isAdmin && (
              <div className="flex items-center gap-2">
                {/* User management */}
                <button
                  onClick={() => setShowUserManagement(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                  title="إدارة مستخدمي النظام"
                >
                  <Users className="size-4 text-indigo-600" />
                  إدارة المستخدمين
                </button>

                {/* Add Event */}
                <button
                  onClick={() => setShowEventForm(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition-all"
                  title="إضافة مناسبة"
                >
                  <CalendarRange className="size-4 text-emerald-600" />
                  إضافة مناسبة
                </button>
              </div>
            )}

            {/* Add campaign (Admin only) */}
            {isAdmin && (
              <button
                onClick={() => {
                  setEditingCampaign(null);
                  setShowCampaignForm(true);
                }}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 px-4 py-2 text-sm font-bold text-white hover:from-indigo-700 hover:to-indigo-800 transition-all shadow-md"
              >
                <Plus className="size-4" />
                إضافة حملة
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Role Switcher Bar */}
        <div className="bg-indigo-50/80 border-t border-b border-indigo-100/80 px-4 sm:px-6 py-2">
          <div className="max-w-screen-2xl mx-auto flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
              <ShieldCheck className="size-4 text-indigo-600" />
              <span>تجربة أدوار المستخدمين والصلاحيات:</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {ROLES_LIST.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setCurrentRole(r.id)}
                  title={r.desc}
                  className={cn(
                    'flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all',
                    currentRole === r.id
                      ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-400'
                      : 'bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-100',
                  )}
                >
                  {currentRole === r.id && <UserCheck className="size-3" />}
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Legend bar */}
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-2">
          <div className="flex items-center gap-4 flex-wrap text-xs font-medium text-gray-600">
            <LegendItem color="#F3F4F6" border="#E5E7EB" label="عطلة نهاية الأسبوع (جمعة وسبت)" />
            <LegendItem color="#D1FAE5" border="#6EE7B7" label="إجازة رسمية (أخضر)" />
            <LegendItem color="#DBEAFE" border="#93C5FD" label="موسم دراسي (شريط علوي أزرق)" />
            <LegendItem color="#EEF2FF" border="#A5B4FC" label="حملات تسويقية مجدولة" />
          </div>
        </div>
      </div>

      {/* ── Year header ─────────────────────────────────────── */}
      <div className="max-w-screen-2xl mx-auto w-full px-4 sm:px-6 pt-6 pb-2">
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-gradient-to-l from-indigo-200 to-transparent" />
          <h2 className="text-2xl font-black text-indigo-800 tracking-tight">
            تقويم عام {activeYear}
          </h2>
          <div className="h-px flex-1 bg-gradient-to-r from-indigo-200 to-transparent" />
        </div>
      </div>

      {/* ── Calendar Grid ────────────────────────────────────── */}
      <div className="flex-1 max-w-screen-2xl mx-auto w-full px-4 sm:px-6 pb-28">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 py-4">
          {visibleMonths.map(({ year, month }) => (
            <MonthGrid
              key={`${year}-${month}`}
              year={year}
              month={month}
              events={events}
              campaigns={campaigns}
              onDayClick={setSelectedDay}
            />
          ))}
        </div>
      </div>

      {/* ── Floating Action Button (Change Requests) ─────────── */}
      <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 pb-4 flex justify-center pointer-events-none">
          <button
            onClick={() => setDrawerOpen(true)}
            className="pointer-events-auto relative flex items-center gap-3 rounded-2xl bg-white border border-gray-200 shadow-2xl px-6 py-3.5 text-sm font-bold text-gray-900 hover:shadow-2xl hover:border-indigo-300 hover:scale-105 transition-all duration-200 group"
          >
            {/* Pulse dot for pending */}
            {pendingCount > 0 && (
              <span className="absolute -top-2 -start-2 flex size-5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex size-5 rounded-full bg-amber-500 items-center justify-center text-[10px] font-bold text-white">
                  {pendingCount}
                </span>
              </span>
            )}

            <div className="flex items-center justify-center size-8 rounded-xl bg-indigo-600 text-white group-hover:bg-indigo-700 transition-colors">
              <CalendarDays className="size-4" />
            </div>
            <span className="text-gray-900">طلبات التعديل</span>

            {/* Mini status pills */}
            <div className="flex gap-1 items-center">
              {pendingCount > 0 ? (
                <span className="rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5">
                  {pendingCount} قيد الانتظار
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5">
                  مكتمل
                </span>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* ── Day Detail Modal ─────────────────────────────────── */}
      {selectedDay && (
        <DayDetailModal
          dateStr={selectedDay}
          events={events}
          campaigns={campaigns}
          userRole={currentRole}
          currentUserId={ROLE_TO_USER_ID[currentRole]}
          onClose={() => setSelectedDay(null)}
          onEditCampaign={(c) => {
            setEditingCampaign(c);
            setShowCampaignForm(true);
          }}
          onRefreshCampaigns={refreshCampaigns}
          onRefreshEvents={refreshEvents}
        />
      )}

      {/* ── Campaign Form Modal (Admin) ──────────────────────── */}
      {showCampaignForm && (
        <CampaignFormModal
          initialData={editingCampaign}
          onClose={() => {
            setShowCampaignForm(false);
            setEditingCampaign(null);
          }}
          onSaved={() => {
            setShowCampaignForm(false);
            setEditingCampaign(null);
            refreshCampaigns();
          }}
        />
      )}

      {/* ── Calendar Event Form Modal (Admin) ────────────────── */}
      {showEventForm && (
        <CalendarEventFormModal
          onClose={() => setShowEventForm(false)}
          onSaved={() => {
            setShowEventForm(false);
            refreshEvents();
          }}
        />
      )}

      {/* ── Campaigns Manager Modal (search + full control) ──── */}
      {showManager && (
        <CampaignsManagerModal
          campaigns={campaigns}
          userRole={currentRole}
          initialQuery={managerQuery}
          onClose={() => setShowManager(false)}
          onAdd={() => {
            setShowManager(false);
            setEditingCampaign(null);
            setShowCampaignForm(true);
          }}
          onEdit={(c) => {
            setShowManager(false);
            setEditingCampaign(c);
            setShowCampaignForm(true);
          }}
          onRefresh={refreshCampaigns}
        />
      )}

      {/* ── User Management Modal (Admin) ────────────────────── */}
      {showUserManagement && (
        <UserManagementModal
          currentUserId={ROLE_TO_USER_ID[currentRole]}
          onClose={() => setShowUserManagement(false)}
        />
      )}

      {/* ── Change Requests Drawer ───────────────────────────── */}
      <ChangeRequestsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        requests={requests}
        campaigns={campaigns}
        userRole={currentRole}
        currentUserId={ROLE_TO_USER_ID[currentRole]}
        onRefresh={refreshRequests}
        onRequestUpdate={handleRequestUpdate}
        onRequestCreate={handleRequestCreate}
      />
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────
function LegendItem({
  color,
  border,
  label,
}: {
  color: string;
  border: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className="inline-block size-3.5 rounded border"
        style={{ backgroundColor: color, borderColor: border }}
      />
      <span>{label}</span>
    </div>
  );
}


