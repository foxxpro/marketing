'use client';

// src/components/calendar/campaigns-manager-modal.tsx
// لوحة إدارة الحملات: بحث + تحكم كامل (تعديل/حذف/إضافة) لكل الحملات
// Campaigns manager: search + full control (edit / delete / add) over all campaigns.

import { useMemo, useState } from 'react';
import {
  X, Search, Plus, Edit2, Trash2, Calendar, Tag, Loader2, LayoutList,
} from 'lucide-react';
import type { CalendarCampaign } from '@/domain/calendar/entities/calendar-campaign';
import { assetLabel, assetColor } from '@/domain/calendar/entities/campaign-assets';
import type { CalendarRole } from '@/actions/calendar/roles';
import { deleteCalendarCampaign } from '@/actions/calendar/campaigns';
import { formatArabicDate } from './calendar-utils';

interface Props {
  campaigns: CalendarCampaign[];
  userRole: CalendarRole;
  initialQuery?: string;
  onClose: () => void;
  onAdd: () => void;
  onEdit: (campaign: CalendarCampaign) => void;
  onRefresh: () => void;
}

export function CampaignsManagerModal({
  campaigns,
  userRole,
  initialQuery = '',
  onClose,
  onAdd,
  onEdit,
  onRefresh,
}: Props) {
  const isAdmin = userRole === 'admin';
  const [query, setQuery] = useState(initialQuery);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...campaigns].sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (!q) return list;
    return list.filter((c) => {
      const inElements = c.elements.some(
        (code) =>
          code.toLowerCase().includes(q) || assetLabel(code).toLowerCase().includes(q),
      );
      return (
        c.title.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q) ||
        inElements
      );
    });
  }, [campaigns, query]);

  async function handleDelete(id: string) {
    if (!confirm('هل أنت متأكد من إلغاء/حذف هذه الحملة نهائياً؟ ستُحذف جميع الطلبات والتعليقات المرتبطة بها.')) {
      return;
    }
    setDeletingId(id);
    setError(null);
    const result = await deleteCalendarCampaign(id);
    setDeletingId(null);
    if (result.success) {
      onRefresh();
    } else {
      setError(result.error);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={onClose} />
      <div
        className="fixed inset-y-0 end-0 w-full max-w-xl bg-white shadow-2xl z-50 flex flex-col"
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="إدارة الحملات"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <LayoutList className="size-5" />
            <div>
              <h2 className="text-lg font-bold">إدارة الحملات التسويقية</h2>
              <p className="text-xs text-indigo-200">
                {isAdmin ? 'تحكم كامل: تعديل، إلغاء، وإضافة' : 'استعراض وبحث الحملات'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20">
            <X className="size-5" />
          </button>
        </div>

        {/* Toolbar: search + add */}
        <div className="p-4 border-b bg-gray-50 shrink-0 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 -translate-y-1/2 start-3 size-4 text-gray-400 pointer-events-none" />
            {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالعنوان، الوصف، أو عنصر الحملة..."
              className="w-full rounded-lg border border-gray-300 ps-9 pe-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>
          {isAdmin && (
            <button
              onClick={onAdd}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors shrink-0"
            >
              <Plus className="size-4" />
              إضافة
            </button>
          )}
        </div>

        {/* Result count */}
        <div className="px-4 py-2 text-xs text-gray-500 border-b shrink-0">
          {filtered.length} حملة {query.trim() ? 'مطابقة للبحث' : 'إجمالاً'}
        </div>

        {error && (
          <div className="mx-4 mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 shrink-0">
            {error}
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-400 gap-3">
              <Calendar className="size-10 opacity-30" />
              <p className="text-sm font-medium">
                {query.trim() ? 'لا توجد حملات مطابقة لبحثك' : 'لا توجد حملات بعد'}
              </p>
            </div>
          ) : (
            filtered.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: c.colorCode }} />
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-gray-900 text-sm leading-tight">{c.title}</h3>
                    {isAdmin && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onEdit(c)}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                          title="تعديل الحملة"
                        >
                          <Edit2 className="size-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c.id)}
                          disabled={deletingId === c.id}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all disabled:opacity-50"
                          title="إلغاء/حذف الحملة"
                        >
                          {deletingId === c.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Trash2 className="size-4" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <Calendar className="size-3.5" />
                    <span>
                      {formatArabicDate(c.startDate)} — {formatArabicDate(c.endDate)}
                    </span>
                  </div>

                  {c.elements.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {c.elements.map((code) => (
                        <span
                          key={code}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: assetColor(code) }}
                        >
                          <Tag className="size-2.5" />
                          {assetLabel(code)}
                        </span>
                      ))}
                    </div>
                  )}

                  {c.description && (
                    <p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-2.5 leading-relaxed">
                      {c.description}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
