'use client';

// src/components/calendar/user-management-modal.tsx
// Dashboard modal for managing enterprise users and roles (Admin only)

import { useState, useEffect, useTransition } from 'react';
import { X, UserPlus, Shield, Trash2, Mail, Loader2, User } from 'lucide-react';
import { fetchProfiles, createProfile, updateProfileRole, deleteProfile } from '@/actions/calendar/users';
import type { CalendarProfile } from '@/infrastructure/calendar/in-memory-store';
import type { CalendarRole } from '@/actions/calendar/roles';
import { cn } from '@/lib/utils';

interface Props {
  onClose: () => void;
  currentUserId: string;
}

const ROLES_MAP: Record<CalendarRole, { label: string; color: string; desc: string }> = {
  admin: { label: 'مدير النظام (Admin)', color: 'bg-red-100 text-red-800 border-red-200', desc: 'صلاحيات كاملة' },
  marketing_user: { label: 'فريق التسويق', color: 'bg-indigo-100 text-indigo-800 border-indigo-200', desc: 'إنشاء طلبات تعديل وتعليقات' },
  financial_manager: { label: 'المدير المالي', color: 'bg-emerald-100 text-emerald-800 border-emerald-200', desc: 'الاعتماد المالي للطلبات' },
  top_management: { label: 'الإدارة العليا', color: 'bg-purple-100 text-purple-800 border-purple-200', desc: 'الاعتماد الإداري للطلبات' },
  sales_manager: { label: 'مدير مبيعات', color: 'bg-gray-100 text-gray-800 border-gray-200', desc: 'موروث من الباقات' },
  sales_rep: { label: 'مندوب مبيعات', color: 'bg-gray-100 text-gray-800 border-gray-200', desc: 'موروث من الباقات' },
};

export function UserManagementModal({ onClose, currentUserId }: Props) {
  const [profiles, setProfiles] = useState<CalendarProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  // Create form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CalendarRole>('marketing_user');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadProfiles();
  }, []);

  async function loadProfiles() {
    setLoading(true);
    const data = await fetchProfiles();
    setProfiles(data);
    setLoading(false);
  }

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      setFormError('يرجى ملء جميع الحقول الإلزامية');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    setFormSuccess(null);

    const result = await createProfile({ fullName: fullName.trim(), email: email.trim(), role });
    setSubmitting(false);

    if (result.success) {
      setFullName('');
      setEmail('');
      setRole('marketing_user');
      setFormSuccess('تم إضافة المستخدم بنجاح');
      loadProfiles();
    } else {
      setFormError(result.error);
    }
  }

  function handleRoleChange(id: string, nextRole: CalendarRole) {
    startTransition(async () => {
      const result = await updateProfileRole(id, nextRole);
      if (result.success) {
        setProfiles((prev) =>
          prev.map((p) => (p.id === id ? { ...p, role: nextRole } : p)),
        );
      } else {
        alert(result.error);
      }
    });
  }

  function handleDeleteUser(id: string) {
    if (!confirm('هل أنت متأكد من حذف هذا المستخدم نهائياً؟')) return;
    startTransition(async () => {
      const result = await deleteProfile(id);
      if (result.success) {
        setProfiles((prev) => prev.filter((p) => p.id !== id));
      } else {
        alert(result.error);
      }
    });
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]" onClick={onClose} />
      <div
        className="fixed inset-y-6 end-6 start-6 md:start-auto md:w-[600px] bg-white rounded-2xl shadow-2xl z-[61] flex flex-col overflow-hidden"
        dir="rtl"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-indigo-700 to-indigo-600 text-white shrink-0">
          <div className="flex items-center gap-2">
            <Shield className="size-5" />
            <h2 className="text-lg font-bold">لوحة إدارة المستخدمين والصلاحيات</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors">
            <X className="size-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Add User Section */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-4">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5 border-b pb-2">
              <UserPlus className="size-4 text-indigo-600" />
              إضافة مستخدم جديد للنظام
            </h3>
            
            <form onSubmit={handleAddUser} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-gray-600 mb-1">الاسم الكامل</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  placeholder="الاسم الثلاثي للموظف"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">البريد الإلكتروني</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  placeholder="username@ame-erp.com"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">الدور والصلاحية</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as CalendarRole)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  <option value="marketing_user">فريق التسويق (Marketing_User)</option>
                  <option value="financial_manager">المدير المالي (Financial_Manager)</option>
                  <option value="top_management">الإدارة العليا (Top_Management)</option>
                  <option value="admin">مدير النظام (Admin)</option>
                </select>
              </div>

              {formError && (
                <p className="sm:col-span-2 text-xs text-red-600 font-semibold bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                  ⚠️ {formError}
                </p>
              )}

              {formSuccess && (
                <p className="sm:col-span-2 text-xs text-emerald-600 font-semibold bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">
                  ✓ {formSuccess}
                </p>
              )}

              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="size-3.5 animate-spin" /> : <UserPlus className="size-3.5" />}
                  إضافة المستخدم
                </button>
              </div>
            </form>
          </div>

          {/* Users List Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-gray-900 border-b pb-2">قائمة مستخدمي النظام الحاليين</h3>

            {loading ? (
              <div className="flex justify-center items-center py-10 text-indigo-600">
                <Loader2 className="size-8 animate-spin" />
              </div>
            ) : (
              <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden bg-white">
                {profiles.map((profile) => {
                  const roleInfo = ROLES_MAP[profile.role] || { label: profile.role, color: 'bg-gray-100 text-gray-800' };
                  const isSelf = profile.id === currentUserId;

                  return (
                    <div key={profile.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-9 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                          <User className="size-4.5 text-indigo-600" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-gray-900 flex items-center gap-1.5 truncate">
                            {profile.fullName}
                            {isSelf && (
                              <span className="text-[10px] bg-indigo-100 text-indigo-800 rounded-full px-1.5 py-0.5">
                                أنت
                              </span>
                            )}
                          </h4>
                          <p className="text-[11px] text-gray-500 flex items-center gap-1 truncate mt-0.5">
                            <Mail className="size-3 shrink-0" />
                            {profile.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {/* Role Select */}
                        {isSelf ? (
                          <span className={cn('text-[11px] font-semibold border rounded-full px-2 py-0.5', roleInfo.color)}>
                            {roleInfo.label}
                          </span>
                        ) : (
                          <select
                            value={profile.role}
                            disabled={isPending}
                            onChange={(e) => handleRoleChange(profile.id, e.target.value as CalendarRole)}
                            className="rounded-lg border border-gray-300 px-2 py-1 text-xs focus:outline-none bg-white font-medium text-gray-700"
                          >
                            <option value="marketing_user">فريق التسويق</option>
                            <option value="financial_manager">المدير المالي</option>
                            <option value="top_management">الإدارة العليا</option>
                            <option value="admin">مدير النظام</option>
                          </select>
                        )}

                        {/* Delete Button */}
                        {!isSelf && (
                          <button
                            onClick={() => handleDeleteUser(profile.id)}
                            disabled={isPending}
                            className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-all"
                            title="حذف المستخدم"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 px-4 py-2 text-xs font-semibold"
          >
            إغلاق
          </button>
        </div>
      </div>
    </>
  );
}
