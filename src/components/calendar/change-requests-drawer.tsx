'use client';

// src/components/calendar/change-requests-drawer.tsx
// Bottom/side drawer for change request approval workflow

import { useState, useEffect, useTransition, useCallback } from 'react';
import {
  X,
  ClipboardCheck,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquare,
  Send,
  Plus,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChangeRequest } from '@/domain/calendar/entities/change-request';
import {
  CHANGE_REQUEST_STATUS_LABELS,
  CHANGE_REQUEST_STATUS_COLORS,
} from '@/domain/calendar/entities/change-request';
import type { CalendarCampaign } from '@/domain/calendar/entities/calendar-campaign';
import type { CalendarRole } from '@/actions/calendar/roles';
import type { CalendarComment } from '@/domain/calendar/entities/calendar-comment';
import {
  toggleFinanceApproval,
  toggleTopManagementApproval,
  updateAdminComment,
  rejectChangeRequest,
  createChangeRequest,
  deleteChangeRequest,
} from '@/actions/calendar/change-requests';
import { fetchComments, createComment, deleteComment } from '@/actions/calendar/comments';

interface Props {
  open: boolean;
  onClose: () => void;
  requests: ChangeRequest[];
  campaigns: CalendarCampaign[];
  userRole: CalendarRole;
  currentUserId: string;
  onRefresh: () => void;
  onRequestUpdate?: (updatedRequest: ChangeRequest) => void;
  onRequestCreate?: (newRequest: ChangeRequest) => void;
}

export function ChangeRequestsDrawer({
  open,
  onClose,
  requests,
  campaigns,
  userRole,
  currentUserId,
  onRefresh,
  onRequestUpdate,
  onRequestCreate,
}: Props) {
  const [activeTab, setActiveTab] = useState<'pending' | 'all'>('pending');
  const [showNewRequestForm, setShowNewRequestForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const pendingRequests = requests.filter(
    (r) => r.status === 'pending' || r.status === 'partial_approval',
  );
  const displayedRequests = activeTab === 'pending' ? pendingRequests : requests;

  const canCreateRequest = userRole === 'admin' || userRole === 'marketing_user';

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Drawer */}
      <div
        className={cn(
          'fixed bottom-0 inset-x-0 z-50 bg-white rounded-t-2xl shadow-2xl flex flex-col',
          'transition-transform duration-300 ease-out',
          'max-h-[85vh]',
          open ? 'translate-y-0' : 'translate-y-full',
        )}
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="درج طلبات التعديل"
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-12 h-1 rounded-full bg-gray-300" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pb-3 border-b shrink-0">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="size-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-gray-900">طلبات التعديل</h2>
            {pendingRequests.length > 0 && (
              <span className="inline-flex items-center justify-center size-5 rounded-full bg-amber-500 text-white text-xs font-bold">
                {pendingRequests.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {canCreateRequest && (
              <button
                onClick={() => setShowNewRequestForm(true)}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
              >
                <Plus className="size-3.5" />
                طلب جديد
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100">
              <X className="size-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b shrink-0">
          <TabButton
            active={activeTab === 'pending'}
            onClick={() => setActiveTab('pending')}
            label={`قيد الانتظار (${pendingRequests.length})`}
          />
          <TabButton
            active={activeTab === 'all'}
            onClick={() => setActiveTab('all')}
            label={`جميع الطلبات (${requests.length})`}
          />
        </div>

        {/* Requests list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {displayedRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-400 gap-3">
              <ClipboardCheck className="size-10 opacity-30" />
              <p className="text-sm font-medium">
                {activeTab === 'pending' ? 'لا توجد طلبات قيد الانتظار' : 'لا توجد طلبات تعديل'}
              </p>
            </div>
          ) : (
            displayedRequests.map((req) => (
              <ChangeRequestCard
                key={req.id}
                request={req}
                userRole={userRole}
                currentUserId={currentUserId}
                expanded={expandedId === req.id}
                onToggleExpand={() =>
                  setExpandedId((prev) => (prev === req.id ? null : req.id))
                }
                onRefresh={onRefresh}
                onRequestUpdate={onRequestUpdate}
              />
            ))
          )}
        </div>
      </div>

      {/* New Request Form */}
      {showNewRequestForm && (
        <NewChangeRequestForm
          campaigns={campaigns}
          onClose={() => setShowNewRequestForm(false)}
          onSaved={(newReq) => {
            setShowNewRequestForm(false);
            if (newReq && onRequestCreate) {
              onRequestCreate(newReq);
            } else {
              onRefresh();
            }
          }}
        />
      )}
    </>
  );
}

// ── Tab Button ────────────────────────────────────────────────
function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex-1 py-2.5 text-sm font-bold border-b-2 transition-colors',
        active
          ? 'border-indigo-600 text-indigo-600'
          : 'border-transparent text-gray-500 hover:text-gray-700',
      )}
    >
      {label}
    </button>
  );
}

// ── Single Change Request Card ────────────────────────────────
function ChangeRequestCard({
  request,
  userRole,
  currentUserId,
  expanded,
  onToggleExpand,
  onRefresh,
  onRequestUpdate,
}: {
  request: ChangeRequest;
  userRole: CalendarRole;
  currentUserId: string;
  expanded: boolean;
  onToggleExpand: () => void;
  onRefresh: () => void;
  onRequestUpdate?: (updated: ChangeRequest) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [adminComment, setAdminComment] = useState(request.adminComment ?? '');
  const [commentLoading, setCommentLoading] = useState(false);

  const statusColor = CHANGE_REQUEST_STATUS_COLORS[request.status];
  const statusLabel = CHANGE_REQUEST_STATUS_LABELS[request.status];
  const isApproved = request.status === 'approved';
  const isRejected = request.status === 'rejected';

  const canToggleFinance =
    (userRole === 'financial_manager' || userRole === 'admin') && !isApproved && !isRejected;
  const canToggleTopMgmt =
    (userRole === 'top_management' || userRole === 'admin') && !isApproved && !isRejected;
  const canComment = userRole === 'admin';
  const canReject = userRole === 'admin' && !isRejected && !isApproved;

  function updateClientState(
    financeApproved: boolean,
    topManagementApproved: boolean,
    statusOverride?: ChangeRequest['status'],
    commentOverride?: string | null,
  ) {
    let nextStatus = statusOverride;
    if (!nextStatus) {
      if (financeApproved && topManagementApproved) {
        nextStatus = 'approved';
      } else if (financeApproved || topManagementApproved) {
        nextStatus = 'partial_approval';
      } else {
        nextStatus = 'pending';
      }
    }

    const updated: ChangeRequest = {
      ...request,
      financeApproved,
      topManagementApproved,
      status: nextStatus,
      adminComment: commentOverride !== undefined ? commentOverride : request.adminComment,
      updatedAt: new Date().toISOString(),
    };

    if (onRequestUpdate) {
      onRequestUpdate(updated);
    }
  }

  async function handleFinanceToggle() {
    const nextVal = !request.financeApproved;
    updateClientState(nextVal, request.topManagementApproved);
    startTransition(async () => {
      await toggleFinanceApproval(request.id, nextVal);
      onRefresh();
    });
  }

  async function handleTopMgmtToggle() {
    const nextVal = !request.topManagementApproved;
    updateClientState(request.financeApproved, nextVal);
    startTransition(async () => {
      await toggleTopManagementApproval(request.id, nextVal);
      onRefresh();
    });
  }

  async function handleSaveComment() {
    setCommentLoading(true);
    updateClientState(request.financeApproved, request.topManagementApproved, request.status, adminComment);
    await updateAdminComment(request.id, adminComment);
    setCommentLoading(false);
    onRefresh();
  }

  async function handleReject() {
    updateClientState(request.financeApproved, request.topManagementApproved, 'rejected', adminComment || request.adminComment);
    startTransition(async () => {
      await rejectChangeRequest(request.id, adminComment || undefined);
      onRefresh();
    });
  }

  async function handleDeleteRequest(e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('هل أنت متأكد من حذف/إلغاء هذا طلب التعديل نهائياً؟')) return;
    const result = await deleteChangeRequest(request.id);
    if (result.success) {
      onRefresh();
    } else {
      alert(result.error);
    }
  }

  return (
    <div
      className={cn(
        'rounded-xl border-2 overflow-hidden transition-all duration-200',
        isApproved && 'border-emerald-300 bg-emerald-50',
        isRejected && 'border-red-250 bg-red-50',
        !isApproved && !isRejected && 'border-gray-200 bg-white hover:border-indigo-200',
      )}
    >
      {/* Card Header */}
      <div
        className="flex items-start gap-3 p-4 cursor-pointer"
        onClick={onToggleExpand}
      >
        {/* Status Icon */}
        <div className="shrink-0 mt-0.5">
          {isApproved ? (
            <CheckCircle2 className="size-5 text-emerald-600" />
          ) : isRejected ? (
            <XCircle className="size-5 text-red-500" />
          ) : (
            <AlertCircle className="size-5 text-amber-500" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          {/* Campaign name */}
          <p className="text-sm font-semibold text-gray-900 truncate">
            {request.campaignTitle ?? 'حملة غير معروفة'}
          </p>
          {/* Submitter */}
          <p className="text-xs text-gray-500 mt-0.5">
            قدّمه: {request.submittedByName ?? 'مستخدم'}
          </p>
          {/* Status badge */}
          <span
            className="inline-block mt-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
            style={{ backgroundColor: statusColor }}
          >
            {statusLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(userRole === 'admin' || request.submittedBy === currentUserId) && (
            <button
              onClick={handleDeleteRequest}
              className="p-1 text-gray-400 hover:text-red-650 hover:bg-red-55 rounded transition-all"
              title="حذف الطلب"
            >
              <Trash2 className="size-4" />
            </button>
          )}
          <div className="text-gray-400">
            {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </div>
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-gray-100 pt-3">
          {/* Request details */}
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="text-xs font-semibold text-gray-600 mb-1">تفاصيل الطلب</p>
            <p className="text-sm text-gray-800 leading-relaxed">{request.requestDetails}</p>
          </div>

          {/* Approval toggles */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">الاعتمادات المزدوجة</p>

            {/* Finance approval */}
            <ApprovalToggle
              label="موافقة المدير المالي"
              checked={request.financeApproved}
              disabled={!canToggleFinance || isPending}
              loading={isPending}
              onChange={handleFinanceToggle}
              color="blue"
            />

            {/* Top management approval */}
            <ApprovalToggle
              label="موافقة الإدارة العليا"
              checked={request.topManagementApproved}
              disabled={!canToggleTopMgmt || isPending}
              loading={isPending}
              onChange={handleTopMgmtToggle}
              color="purple"
            />

            {/* Auto-approval notice */}
            {request.financeApproved && request.topManagementApproved && (
              <p className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                <CheckCircle2 className="size-3.5" />
                تمت الموافقة المزدوجة بالكامل — حالة الطلب معتمد تلقائياً
              </p>
            )}
          </div>

          {/* Admin comment */}
          {canComment && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-600 flex items-center gap-1">
                <MessageSquare className="size-3.5" />
                تعليق الإدارة
              </label>
              <textarea
                value={adminComment}
                onChange={(e) => setAdminComment(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none bg-white"
                placeholder="أضف تعليقاً إدارياً..."
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveComment}
                  disabled={commentLoading}
                  className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
                >
                  {commentLoading ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Send className="size-3" />
                  )}
                  حفظ التعليق
                </button>
                {canReject && (
                  <button
                    onClick={handleReject}
                    disabled={isPending}
                    className="flex items-center gap-1.5 rounded-lg bg-red-105 border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-200 disabled:opacity-60 transition-colors"
                  >
                    <XCircle className="size-3" />
                    رفض الطلب
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Show existing admin comment for non-admin */}
          {!canComment && request.adminComment && (
            <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-100">
              <p className="text-xs font-semibold text-indigo-700 mb-1">تعليق الإدارة</p>
              <p className="text-sm text-indigo-900 leading-relaxed">{request.adminComment}</p>
            </div>
          )}

          {/* Embedded Request Comments Section */}
          <RequestCommentsSection
            requestId={request.id}
            userRole={userRole}
            currentUserId={currentUserId}
          />
        </div>
      )}
    </div>
  );
}

// ── Request Comments Section ──────────────────────────────────
function RequestCommentsSection({
  requestId,
  userRole,
  currentUserId,
}: {
  requestId: string;
  userRole: CalendarRole;
  currentUserId: string;
}) {
  const [comments, setComments] = useState<CalendarComment[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);

  const loadComments = useCallback(async () => {
    const data = await fetchComments('change_request', requestId);
    setComments(data);
  }, [requestId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    const result = await createComment({
      entityType: 'change_request',
      entityId: requestId,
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
    <div className="border-t border-gray-150 bg-slate-50/70 p-3 rounded-lg space-y-3 mt-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
        <MessageSquare className="size-3.5 text-indigo-600" />
        <span>النقاش حول الطلب ({comments.length})</span>
      </div>

      {comments.length > 0 && (
        <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
          {comments.map((c) => {
            const isOwner = c.userId === currentUserId;
            const canDelete = userRole === 'admin' || isOwner;
            return (
              <div key={c.id} className="bg-white border border-gray-200 rounded-lg p-2.5 text-xs flex justify-between items-start gap-2 shadow-sm">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-indigo-900">{c.userName}</span>
                    <span className="text-[9px] text-gray-400 font-medium">
                      {new Date(c.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-gray-700 mt-1 leading-relaxed">{c.commentText}</p>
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

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="اكتب تعليقاً على هذا الطلب..."
          className="flex-1 rounded-lg border border-gray-350 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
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

// ── Approval Toggle ───────────────────────────────────────────
function ApprovalToggle({
  label,
  checked,
  disabled,
  loading,
  onChange,
  color,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  loading: boolean;
  onChange: () => void;
  color: 'blue' | 'purple';
}) {
  const colorMap = {
    blue: { track: 'bg-blue-500', ring: 'focus:ring-blue-500', dot: 'bg-blue-50 border-blue-300' },
    purple: { track: 'bg-purple-500', ring: 'focus:ring-purple-500', dot: 'bg-purple-50 border-purple-300' },
  };
  const c = colorMap[color];

  return (
    <div
      className={cn(
        'flex items-center justify-between rounded-lg border p-3 transition-colors',
        checked ? c.dot : 'bg-white border-gray-200',
      )}
    >
      <span className="text-sm font-semibold text-gray-800">{label}</span>
      <div className="flex items-center gap-2">
        {loading && <Loader2 className="size-3.5 animate-spin text-gray-400" />}
        <button
          role="switch"
          aria-checked={checked}
          onClick={onChange}
          disabled={disabled}
          className={cn(
            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200',
            'focus:outline-none focus:ring-2 focus:ring-offset-2',
            c.ring,
            checked ? c.track : 'bg-gray-200',
            disabled && 'opacity-50 cursor-not-allowed',
          )}
        >
          <span
            className={cn(
              'pointer-events-none inline-block size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
              checked ? 'translate-x-5' : 'translate-x-0',
            )}
          />
        </button>
        <span
          className={cn(
            'text-xs font-bold min-w-[40px] text-center',
            checked ? 'text-emerald-600' : 'text-gray-400',
          )}
        >
          {checked ? 'موافق' : 'معلق'}
        </span>
      </div>
    </div>
  );
}

// ── New Change Request Form ───────────────────────────────────
function NewChangeRequestForm({
  campaigns,
  onClose,
  onSaved,
}: {
  campaigns: CalendarCampaign[];
  onClose: () => void;
  onSaved: (newReq?: ChangeRequest) => void;
}) {
  const [campaignId, setCampaignId] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!campaignId || !details.trim()) {
      setError('يرجى اختيار حملة وكتابة تفاصيل الطلب');
      return;
    }
    setLoading(true);
    const selectedCampaign = campaigns.find(c => c.id === campaignId);
    const result = await createChangeRequest({ campaignId, requestDetails: details.trim() });
    setLoading(false);
    if (result.success) {
      const createdReq: ChangeRequest = {
        ...result.data,
        campaignTitle: selectedCampaign?.title || 'حملة تسويقية',
        submittedByName: 'مستخدم (فريق التسويق)',
      };
      onSaved(createdReq);
    } else {
      setError(result.error);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-[60]" onClick={onClose} />
      <div
        className="fixed inset-y-4 end-4 start-4 max-w-md mx-auto bg-white rounded-2xl shadow-2xl z-[61] flex flex-col overflow-hidden"
        dir="rtl"
      >
        <div className="flex items-center justify-between p-4 border-b bg-indigo-650 text-white shrink-0">
          <h3 className="font-bold text-lg">طلب تعديل جديد</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20">
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4 font-medium">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              الحملة المستهدفة <span className="text-red-500">*</span>
            </label>
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white font-medium"
              required
            >
              <option value="">-- اختر الحملة --</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              تفاصيل التعديل المطلوب <span className="text-red-500">*</span>
            </label>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={5}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none bg-white font-medium"
              placeholder="اشرح التعديلات المطلوبة على الحملة..."
              required
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
        </form>

        <div className="flex gap-3 p-4 border-t bg-gray-50 shrink-0">
          <button onClick={onClose} className="flex-1 rounded-lg border border-gray-300 py-2.5 text-sm font-medium text-gray-750 hover:bg-gray-100 bg-white">
            إلغاء
          </button>
          <button
            onClick={handleSubmit as unknown as React.MouseEventHandler}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {loading ? 'جارٍ الإرسال...' : 'إرسال الطلب'}
          </button>
        </div>
      </div>
    </>
  );
}
