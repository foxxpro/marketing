'use client';

// src/components/calendar/day-detail-modal.tsx
// Modal that appears when a day is clicked: shows campaigns and holidays with CRUD & Comments

import { X, Calendar, Tag, FileText, Trash2, Edit2, MessageSquare, Send, Loader2 } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import type { CalendarEvent } from '@/domain/calendar/entities/calendar-event';
import type { CalendarCampaign } from '@/domain/calendar/entities/calendar-campaign';
import type { CalendarComment } from '@/domain/calendar/entities/calendar-comment';
import type { CalendarRole } from '@/actions/calendar/roles';
import {
  getCampaignsForDay,
  getHolidaysForDay,
  isWeekend,
  formatArabicDate,
  ARABIC_DAYS_LONG,
  parseLocalDate,
} from './calendar-utils';
import {
  CAMPAIGN_ELEMENT_LABELS,
  CAMPAIGN_ELEMENT_COLORS,
} from '@/domain/calendar/entities/calendar-campaign';
import { deleteCalendarCampaign } from '@/actions/calendar/campaigns';
import { deleteCalendarEvent } from '@/actions/calendar/events';
import { fetchComments, createComment, deleteComment } from '@/actions/calendar/comments';

interface Props {
  dateStr: string | null;
  events: CalendarEvent[];
  campaigns: CalendarCampaign[];
  userRole: CalendarRole;
  currentUserId: string;
  onClose: () => void;
  onEditCampaign: (campaign: CalendarCampaign) => void;
  onRefreshCampaigns: () => void;
  onRefreshEvents: () => void;
}

export function DayDetailModal({
  dateStr,
  events,
  campaigns,
  userRole,
  currentUserId,
  onClose,
  onEditCampaign,
  onRefreshCampaigns,
  onRefreshEvents,
}: Props) {
  if (!dateStr) return null;

  const dayCampaigns = getCampaignsForDay(dateStr, campaigns);
  const holidays = getHolidaysForDay(dateStr, events);
  const weekend = isWeekend(dateStr);
  const dayDate = parseLocalDate(dateStr);
  const dowLabel = ARABIC_DAYS_LONG[dayDate.getDay()];

  async function handleDeleteEvent(id: string) {
    if (!confirm('هل أنت متأكد من حذف هذه المناسبة؟')) return;
    const result = await deleteCalendarEvent(id);
    if (result.success) {
      onRefreshEvents();
    } else {
      alert(result.error);
    }
  }

  async function handleDeleteCampaign(id: string) {
    if (!confirm('هل أنت متأكد من حذف هذه الحملة التسويقية نهائياً؟ ستُحذف جميع الطلبات والتعليقات المرتبطة بها.')) return;
    const result = await deleteCalendarCampaign(id);
    if (result.success) {
      onRefreshCampaigns();
    } else {
      alert(result.error);
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        className="fixed inset-y-0 start-0 w-full max-w-lg bg-white shadow-2xl z-50 flex flex-col overflow-hidden"
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label={`تفاصيل يوم ${formatArabicDate(dateStr)}`}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 bg-gradient-to-br from-indigo-700 to-indigo-500 text-white shrink-0">
          <div>
            <p className="text-sm text-indigo-200">{dowLabel}</p>
            <h2 className="text-2xl font-bold mt-1">{formatArabicDate(dateStr)}</h2>
            <div className="flex flex-wrap gap-2 mt-3">
              {weekend && (
                <span className="text-xs bg-white/20 border border-white/10 rounded-full px-2.5 py-0.5">
                  عطلة نهاية الأسبوع
                </span>
              )}
              {holidays.map((h) => {
                const canDeleteEvent = userRole === 'admin';
                return (
                  <span
                    key={h.id}
                    className="inline-flex items-center gap-1.5 text-xs bg-emerald-500/20 border border-emerald-400/30 rounded-full px-2.5 py-0.5 font-medium"
                  >
                    🟢 {h.title}
                    {canDeleteEvent && (
                      <button
                        onClick={() => handleDeleteEvent(h.id)}
                        className="text-white hover:text-red-200 transition-colors p-px rounded"
                        title="حذف الحدث"
                      >
                        <X className="size-3" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/20 transition-colors"
            aria-label="إغلاق"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Summary bar */}
        <div className="flex items-center gap-4 px-5 py-3 bg-indigo-50 border-b border-indigo-100 shrink-0">
          <div className="flex items-center gap-1.5 text-sm text-indigo-700 font-semibold">
            <Calendar className="size-4" />
            <span>{dayCampaigns.length} حملة مجدولة</span>
          </div>
        </div>

        {/* Campaigns list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {dayCampaigns.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-400 gap-3">
              <Calendar className="size-10 opacity-30" />
              <p className="text-sm font-medium">لا توجد حملات مجدولة لهذا اليوم</p>
            </div>
          ) : (
            dayCampaigns.map((campaign) => (
              <CampaignCard
                key={campaign.id}
                campaign={campaign}
                userRole={userRole}
                currentUserId={currentUserId}
                onEdit={onEditCampaign}
                onDelete={handleDeleteCampaign}
              />
            ))
          )}
        </div>
      </div>
    </>
  );
}

function CampaignCard({
  campaign,
  userRole,
  currentUserId,
  onEdit,
  onDelete,
}: {
  campaign: CalendarCampaign;
  userRole: CalendarRole;
  currentUserId: string;
  onEdit: (c: CalendarCampaign) => void;
  onDelete: (id: string) => void;
}) {
  const isAdmin = userRole === 'admin';

  return (
    <div
      className="rounded-xl border border-gray-250 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow"
    >
      {/* Color stripe */}
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: campaign.colorCode }}
      />

      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-semibold text-gray-900 text-sm leading-tight truncate">{campaign.title}</h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isAdmin && (
              <>
                <button
                  onClick={() => onEdit(campaign)}
                  className="p-1 text-gray-400 hover:text-indigo-650 hover:bg-indigo-50 rounded transition-all"
                  title="تعديل الحملة"
                >
                  <Edit2 className="size-3.5" />
                </button>
                <button
                  onClick={() => onDelete(campaign.id)}
                  className="p-1 text-gray-400 hover:text-red-650 hover:bg-red-50 rounded transition-all"
                  title="حذف الحملة"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </>
            )}
            <span
              className="text-[10px] font-bold text-white rounded-full px-2 py-0.5"
              style={{ backgroundColor: campaign.colorCode }}
            >
              حملة
            </span>
          </div>
        </div>

        {/* Dates */}
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <Calendar className="size-3.5" />
          <span>
            {formatArabicDate(campaign.startDate)} — {formatArabicDate(campaign.endDate)}
          </span>
        </div>

        {/* Elements */}
        {campaign.elements.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {campaign.elements.map((el) => (
              <span
                key={el}
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: CAMPAIGN_ELEMENT_COLORS[el] ?? '#6366F1' }}
              >
                <Tag className="size-2.5" />
                {CAMPAIGN_ELEMENT_LABELS[el] ?? el}
              </span>
            ))}
          </div>
        )}

        {/* Description */}
        {campaign.description && (
          <div className="flex gap-1.5 text-xs text-gray-600 bg-gray-50 rounded-lg p-2.5">
            <FileText className="size-3.5 shrink-0 mt-0.5 text-gray-400" />
            <p className="leading-relaxed">{campaign.description}</p>
          </div>
        )}
      </div>

      {/* Collapsible/Embedded Comments Section */}
      <CampaignCommentsSection
        campaignId={campaign.id}
        userRole={userRole}
        currentUserId={currentUserId}
      />
    </div>
  );
}

function CampaignCommentsSection({
  campaignId,
  userRole,
  currentUserId,
}: {
  campaignId: string;
  userRole: CalendarRole;
  currentUserId: string;
}) {
  const [comments, setComments] = useState<CalendarComment[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);

  const loadComments = useCallback(async () => {
    const data = await fetchComments('campaign', campaignId);
    setComments(data);
  }, [campaignId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    const result = await createComment({
      entityType: 'campaign',
      entityId: campaignId,
      commentText: text.trim(),
    });
    setLoading(false);
    if (result.success) {
      setText('');
      loadComments();
    } else {
      alert(result.error);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!confirm('هل أنت متأكد من حذف هذا التعليق؟')) return;
    const result = await deleteComment(commentId);
    if (result.success) {
      loadComments();
    } else {
      alert(result.error);
    }
  }

  return (
    <div className="border-t border-gray-150 bg-slate-50/70 p-3.5 space-y-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
        <MessageSquare className="size-3.5 text-indigo-600" />
        <span>المناقشة والتعليقات ({comments.length})</span>
      </div>

      {comments.length > 0 && (
        <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
          {comments.map((c) => {
            const isOwner = c.userId === currentUserId;
            const canDelete = userRole === 'admin' || isOwner;
            return (
              <div key={c.id} className="bg-white border border-gray-200 rounded-lg p-2.5 text-xs flex justify-between items-start gap-2 shadow-sm">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-indigo-900">{c.userName}</span>
                    <span className="text-[9px] text-gray-400">
                      {new Date(c.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-gray-750 mt-1 leading-relaxed">{c.commentText}</p>
                </div>
                {canDelete && (
                  <button
                    onClick={() => handleDeleteComment(c.id)}
                    className="text-gray-400 hover:text-red-650 transition-colors p-0.5 rounded shrink-0"
                    title="حذف التعليق"
                  >
                    <Trash2 className="size-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add comment form */}
      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="اكتب تعليقاً مؤسسياً هنا..."
          className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
        />
        <button
          type="submit"
          disabled={loading || !text.trim()}
          className="rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-3 py-1.5 text-xs font-bold transition-all shrink-0 flex items-center justify-center"
        >
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
        </button>
      </form>
    </div>
  );
}
