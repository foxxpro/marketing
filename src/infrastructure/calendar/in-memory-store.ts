// src/infrastructure/calendar/in-memory-store.ts
// Client/Server-safe persistent memory store for offline/demo run

import type { CalendarCampaign } from '@/domain/calendar/entities/calendar-campaign';
import type { CalendarEvent } from '@/domain/calendar/entities/calendar-event';
import type { ChangeRequest } from '@/domain/calendar/entities/change-request';
import type { CalendarComment } from '@/domain/calendar/entities/calendar-comment';
import type { CalendarRole } from '@/actions/calendar/roles';

export interface CalendarProfile {
  id: string;
  fullName: string;
  email: string;
  role: CalendarRole;
  createdAt: string;
}

interface CalendarDb {
  campaigns: CalendarCampaign[];
  events: CalendarEvent[];
  changeRequests: ChangeRequest[];
  comments: CalendarComment[];
  profiles: CalendarProfile[];
}

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateWeekends(): CalendarEvent[] {
  const list: CalendarEvent[] = [];
  const start = new Date(2026, 0, 1);
  const end = new Date(2027, 11, 31);
  const current = new Date(start);

  while (current <= end) {
    const dow = current.getDay();
    if (dow === 5 || dow === 6) { // Friday or Saturday
      const dStr = formatDate(current);
      list.push({
        id: `weekend-${dStr}`,
        title: 'عطلة نهاية الأسبوع',
        startDate: dStr,
        endDate: dStr,
        eventType: 'weekend',
        colorCode: '#F3F4F6',
        isSystem: true,
        createdAt: new Date().toISOString(),
      });
    }
    current.setDate(current.getDate() + 1);
  }
  return list;
}

function seed(): CalendarDb {
  const now = new Date().toISOString();

  // Users profiles
  const profiles: CalendarProfile[] = [
    { id: '00000000-0000-0000-0000-000000000001', fullName: 'مدير النظام (تطوير)', email: 'admin@ame-erp.com', role: 'admin', createdAt: now },
    { id: '00000000-0000-0000-0000-000000000002', fullName: 'أحمد محمود (فريق التسويق)', email: 'ahmed.m@ame-erp.com', role: 'marketing_user', createdAt: now },
    { id: '00000000-0000-0000-0000-000000000003', fullName: 'سارة أحمد (فريق التسويق)', email: 'sara.a@ame-erp.com', role: 'marketing_user', createdAt: now },
    { id: '00000000-0000-0000-0000-000000000004', fullName: 'خالد رأفت (المدير المالي)', email: 'khaled.r@ame-erp.com', role: 'financial_manager', createdAt: now },
    { id: '00000000-0000-0000-0000-000000000005', fullName: 'منى منصور (الإدارة العليا)', email: 'mona.m@ame-erp.com', role: 'top_management', createdAt: now },
  ];

  // Campaigns
  const campaigns: CalendarCampaign[] = [
    {
      id: 'demo-1',
      title: 'حملة رمضان الكبرى 2026',
      startDate: '2026-02-15',
      endDate: '2026-04-10',
      elements: ['AST-BILLBOARD', 'AST-FB-POST', 'AST-VIDEO-AD'],
      description: 'حملة رمضان التسويقية الشاملة لعام 2026 تشمل الإعلانات الخارجية والتليفزيون ووسائل التواصل الاجتماعي',
      colorCode: '#8B5CF6',
      createdBy: '00000000-0000-0000-0000-000000000001',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-2',
      title: 'حملة العودة للمدارس',
      startDate: '2026-08-20',
      endDate: '2026-09-30',
      elements: ['AST-SMS', 'AST-GATE', 'AST-IG-POST'],
      description: 'حملة العودة للمدارس مع بداية العام الدراسي الجديد',
      colorCode: '#F59E0B',
      createdBy: '00000000-0000-0000-0000-000000000001',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-3',
      title: 'حملة نهاية العام 2026',
      startDate: '2026-11-01',
      endDate: '2026-12-31',
      elements: ['AST-LED-SCREEN', 'AST-VIDEO-AD', 'AST-SMS', 'AST-MAG-AD'],
      description: 'حملة احتفالية بنهاية العام وبداية الجديد',
      colorCode: '#EC4899',
      createdBy: '00000000-0000-0000-0000-000000000001',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-4',
      title: 'حملة يناير التحفيزية 2027',
      startDate: '2027-01-01',
      endDate: '2027-01-31',
      elements: ['AST-REELS', 'AST-WHATSAPP'],
      description: 'حملة بداية العام الجديد لتحفيز المبيعات',
      colorCode: '#10B981',
      createdBy: '00000000-0000-0000-0000-000000000001',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-5',
      title: 'حملة الصيف 2027',
      startDate: '2027-06-01',
      endDate: '2027-08-31',
      elements: ['AST-BILLBOARD', 'AST-STORIES', 'AST-VIDEO-AD'],
      description: 'الحملة التسويقية الصيفية الكبرى لعام 2027',
      colorCode: '#3B82F6',
      createdBy: '00000000-0000-0000-0000-000000000001',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Holidays and seasons
  const baseEvents: CalendarEvent[] = [
    // 2026 Official Holidays
    { id: 'h1', title: 'عيد الميلاد المجيد', startDate: '2026-01-07', endDate: '2026-01-07', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h2', title: 'ثورة 25 يناير', startDate: '2026-01-25', endDate: '2026-01-25', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h3', title: 'عيد الفطر المبارك', startDate: '2026-03-20', endDate: '2026-03-23', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h4', title: 'شم النسيم', startDate: '2026-04-13', endDate: '2026-04-13', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h5', title: 'عيد العمال', startDate: '2026-05-01', endDate: '2026-05-01', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h6', title: 'عيد الأضحى المبارك', startDate: '2026-05-27', endDate: '2026-05-30', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h7', title: 'رأس السنة الهجرية', startDate: '2026-06-17', endDate: '2026-06-17', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h8', title: 'ثورة 30 يونيو', startDate: '2026-06-30', endDate: '2026-06-30', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h9', title: 'ثورة 23 يوليو', startDate: '2026-07-23', endDate: '2026-07-23', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h10', title: 'المولد النبوي الشريف', startDate: '2026-08-26', endDate: '2026-08-26', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h11', title: 'يوم القوات المسلحة - 6 أكتوبر', startDate: '2026-10-06', endDate: '2026-10-06', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    // 2027 Official Holidays
    { id: 'h12', title: 'عيد الميلاد المجيد', startDate: '2027-01-07', endDate: '2027-01-07', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h13', title: 'ثورة 25 يناير', startDate: '2027-01-25', endDate: '2027-01-25', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h14', title: 'عيد الفطر المبارك', startDate: '2027-03-09', endDate: '2027-03-12', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h15', title: 'شم النسيم', startDate: '2027-04-05', endDate: '2027-04-05', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h16', title: 'عيد العمال', startDate: '2027-05-01', endDate: '2027-05-01', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h17', title: 'عيد الأضحى المبارك', startDate: '2027-05-17', endDate: '2027-05-20', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h18', title: 'رأس السنة الهجرية', startDate: '2027-06-07', endDate: '2027-06-07', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h19', title: 'ثورة 30 يونيو', startDate: '2027-06-30', endDate: '2027-06-30', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h20', title: 'ثورة 23 يوليو', startDate: '2027-07-23', endDate: '2027-07-23', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h21', title: 'المولد النبوي الشريف', startDate: '2027-08-15', endDate: '2027-08-15', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    { id: 'h22', title: 'يوم القوات المسلحة - 6 أكتوبر', startDate: '2027-10-06', endDate: '2027-10-06', eventType: 'official_holiday', colorCode: '#10B981', isSystem: true, createdAt: now },
    // School Seasons
    { id: 's1', title: 'الفصل الدراسي الأول 2026-2027', startDate: '2026-09-15', endDate: '2027-01-15', eventType: 'school_season', colorCode: '#3B82F6', isSystem: true, createdAt: now },
    { id: 's2', title: 'الفصل الدراسي الثاني 2026-2027', startDate: '2027-01-25', endDate: '2027-06-15', eventType: 'school_season', colorCode: '#3B82F6', isSystem: true, createdAt: now },
  ];

  const weekends = generateWeekends();
  const events = [...baseEvents, ...weekends];

  // Change Requests
  const changeRequests: ChangeRequest[] = [
    {
      id: 'req-1',
      campaignId: 'demo-1',
      submittedBy: '00000000-0000-0000-0000-000000000002',
      requestDetails: 'تعديل خطة الإعلانات الخارجية وتكثيف حملات الـ SMS خلال الأسبوع الأول من شهر رمضان',
      adminComment: 'يرجى مراجعة التكلفة المالية قبل الاعتماد النهائي',
      financeApproved: false,
      topManagementApproved: false,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      campaignTitle: 'حملة رمضان الكبرى 2026',
      submittedByName: 'أحمد محمود (فريق التسويق)',
    },
    {
      id: 'req-2',
      campaignId: 'demo-2',
      submittedBy: '00000000-0000-0000-0000-000000000003',
      requestDetails: 'إضافة مطبوعات الفروع في فروع القاهرة والإسكندرية بحجم إضافي',
      adminComment: 'تمت الموافقة المبدئية من التسويق',
      financeApproved: true,
      topManagementApproved: false,
      status: 'partial_approval',
      createdAt: now,
      updatedAt: now,
      campaignTitle: 'حملة العودة للمدارس',
      submittedByName: 'سارة أحمد (فريق التسويق)',
    },
    {
      id: 'req-3',
      campaignId: 'demo-3',
      submittedBy: '00000000-0000-0000-0000-000000000002',
      requestDetails: 'زيادة ميزانية إعلانات التليفزيون لتغطية القنوات الرئيسية في ديسمبر',
      adminComment: 'معتمد بالكامل وفق الميزانية المتاحة',
      financeApproved: true,
      topManagementApproved: true,
      status: 'approved',
      createdAt: now,
      updatedAt: now,
      campaignTitle: 'حملة نهاية العام 2026',
      submittedByName: 'أحمد محمود (فريق التسويق)',
    },
  ];

  // Comments
  const comments: CalendarComment[] = [
    {
      id: 'comm-1',
      entityType: 'campaign',
      entityId: 'demo-1',
      userId: '00000000-0000-0000-0000-000000000002',
      commentText: 'هل قمنا بحجز جميع شاشات كوبري أكتوبر؟',
      createdAt: now,
      userName: 'أحمد محمود (فريق التسويق)',
    },
    {
      id: 'comm-2',
      entityType: 'campaign',
      entityId: 'demo-1',
      userId: '00000000-0000-0000-0000-000000000001',
      commentText: 'نعم، تم الحجز والتأكيد مع شركة الإنتاج الإعلاني.',
      createdAt: now,
      userName: 'مدير النظام (تطوير)',
    },
  ];

  return { campaigns, events, changeRequests, comments, profiles };
}

const globalStore = globalThis as unknown as { __calendarInMemoryDb?: CalendarDb };

export function getCalendarInMemoryDb(): CalendarDb {
  if (!globalStore.__calendarInMemoryDb) {
    globalStore.__calendarInMemoryDb = seed();
  }
  return globalStore.__calendarInMemoryDb;
}
