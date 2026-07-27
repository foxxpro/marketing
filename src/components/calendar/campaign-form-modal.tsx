'use client';

// src/components/calendar/campaign-form-modal.tsx
// Modal for creating / editing a calendar campaign (Admin only)

import { useState, useMemo } from 'react';
import { X, Save, Loader2, Search, Check } from 'lucide-react';
import type { CalendarCampaign, CampaignElement } from '@/domain/calendar/entities/calendar-campaign';
import { ASSETS_BY_CATEGORY, CAMPAIGN_ASSETS } from '@/domain/calendar/entities/campaign-assets';
import { createCalendarCampaign, updateCalendarCampaign } from '@/actions/calendar/campaigns';

const PRESET_COLORS = [
  '#6366F1', '#8B5CF6', '#EC4899', '#F59E0B',
  '#10B981', '#3B82F6', '#EF4444', '#14B8A6',
];

interface Props {
  initialData?: CalendarCampaign | null;
  onClose: () => void;
  onSaved: () => void;
}

export function CampaignFormModal({ initialData, onClose, onSaved }: Props) {
  const isEdit = Boolean(initialData);

  const [title, setTitle] = useState(initialData?.title ?? '');
  const [startDate, setStartDate] = useState(initialData?.startDate ?? '');
  const [endDate, setEndDate] = useState(initialData?.endDate ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [elements, setElements] = useState<CampaignElement[]>(initialData?.elements ?? []);
  const [colorCode, setColorCode] = useState(initialData?.colorCode ?? '#6366F1');
  const [assetQuery, setAssetQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleElement(el: CampaignElement) {
    setElements((prev) =>
      prev.includes(el) ? prev.filter((e) => e !== el) : [...prev, el],
    );
  }

  // Filter the asset catalog by the search query (name or code), keeping category grouping
  const filteredGroups = useMemo(() => {
    const q = assetQuery.trim().toLowerCase();
    if (!q) return ASSETS_BY_CATEGORY;
    return ASSETS_BY_CATEGORY
      .map((g) => ({
        ...g,
        assets: g.assets.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.code.toLowerCase().includes(q) ||
            g.category.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.assets.length > 0);
  }, [assetQuery]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startDate || !endDate) {
      setError('يرجى تعبئة جميع الحقول الإلزامية');
      return;
    }
    if (endDate < startDate) {
      setError('تاريخ الانتهاء لا يمكن أن يكون قبل تاريخ البدء');
      return;
    }

    setLoading(true);
    setError(null);

    const payload = { title: title.trim(), startDate, endDate, elements, description: description || null, colorCode };

    const result = isEdit && initialData
      ? await updateCalendarCampaign(initialData.id, payload)
      : await createCalendarCampaign(payload);

    setLoading(false);

    if (result.success) {
      onSaved();
    } else {
      setError(result.error);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={onClose} />
      <div
        className="fixed inset-y-0 end-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col"
        dir="rtl"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shrink-0">
          <h2 className="text-lg font-bold">
            {isEdit ? 'تعديل الحملة' : 'إضافة حملة جديدة'}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20">
            <X className="size-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Title */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              عنوان الحملة <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="أدخل عنوان الحملة"
              required
            />
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                تاريخ البدء <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                min="2026-01-01"
                max="2027-12-31"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                تاريخ الانتهاء <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate || '2026-01-01'}
                max="2027-12-31"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
          </div>

          {/* Elements multi-select — categorized asset catalog with search */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-semibold text-gray-700">
                عناصر (أصول) الحملة
              </label>
              <div className="flex items-center gap-2">
                {elements.length > 0 && (
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 rounded-full px-2 py-0.5">
                    {elements.length} من {CAMPAIGN_ASSETS.length} محدد
                  </span>
                )}
                {elements.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setElements([])}
                    className="text-[11px] font-medium text-gray-500 hover:text-red-600 transition-colors"
                  >
                    مسح الكل
                  </button>
                )}
              </div>
            </div>

            {/* Asset search box */}
            <div className="relative mb-3">
              <Search className="absolute top-1/2 -translate-y-1/2 start-3 size-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                value={assetQuery}
                onChange={(e) => setAssetQuery(e.target.value)}
                placeholder="ابحث عن أصل بالاسم أو الكود (مثال: شاشات، AST-SMS)"
                className="w-full rounded-lg border border-gray-300 ps-9 pe-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Categorized asset groups */}
            <div className="space-y-3 max-h-72 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50/60 p-3">
              {filteredGroups.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-4">
                  لا توجد أصول مطابقة لبحثك
                </p>
              )}
              {filteredGroups.map((group) => (
                <div key={group.category}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className="size-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: group.color }}
                    />
                    <span className="text-xs font-bold text-gray-700">{group.category}</span>
                    <span className="text-[10px] text-gray-400">({group.assets.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.assets.map((asset) => {
                      const selected = elements.includes(asset.code);
                      return (
                        <button
                          key={asset.code}
                          type="button"
                          onClick={() => toggleElement(asset.code)}
                          title={asset.code}
                          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium border-2 transition-all"
                          style={{
                            backgroundColor: selected ? group.color : 'white',
                            borderColor: group.color,
                            color: selected ? 'white' : '#374151',
                          }}
                        >
                          {selected && <Check className="size-3" />}
                          {asset.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Color picker */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              لون الحملة
            </label>
            <div className="flex items-center gap-3 flex-wrap">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColorCode(c)}
                  className="size-7 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    backgroundColor: c,
                    borderColor: colorCode === c ? '#1e1b4b' : 'transparent',
                    transform: colorCode === c ? 'scale(1.2)' : undefined,
                  }}
                  aria-label={c}
                />
              ))}
              <input
                type="color"
                value={colorCode}
                onChange={(e) => setColorCode(e.target.value)}
                className="size-7 rounded-full border border-gray-300 cursor-pointer"
                title="لون مخصص"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              وصف الحملة
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              placeholder="أدخل وصفاً للحملة (اختياري)"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center gap-3 p-4 border-t bg-gray-50 shrink-0">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-gray-300 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            إلغاء
          </button>
          <button
            onClick={handleSubmit as unknown as React.MouseEventHandler}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {loading ? 'جارٍ الحفظ...' : isEdit ? 'تحديث الحملة' : 'إضافة الحملة'}
          </button>
        </div>
      </div>
    </>
  );
}
