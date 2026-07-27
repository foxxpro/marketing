// src/domain/calendar/entities/change-request.ts

export type ChangeRequestStatus =
  | 'pending'
  | 'partial_approval'
  | 'approved'
  | 'rejected';

export const CHANGE_REQUEST_STATUS_LABELS: Record<ChangeRequestStatus, string> = {
  pending: 'قيد الانتظار',
  partial_approval: 'موافقة جزئية',
  approved: 'معتمد',
  rejected: 'مرفوض',
};

export const CHANGE_REQUEST_STATUS_COLORS: Record<ChangeRequestStatus, string> = {
  pending: '#F59E0B',
  partial_approval: '#3B82F6',
  approved: '#10B981',
  rejected: '#EF4444',
};

export interface ChangeRequest {
  id: string;
  campaignId: string;
  submittedBy: string | null;
  requestDetails: string;
  adminComment: string | null;
  financeApproved: boolean;
  topManagementApproved: boolean;
  status: ChangeRequestStatus;
  createdAt: string;
  updatedAt: string;
  // Joined fields
  campaignTitle?: string;
  submittedByName?: string;
}

export type CreateChangeRequestInput = Pick<
  ChangeRequest,
  'campaignId' | 'requestDetails'
>;

export type UpdateChangeRequestInput = Partial<
  Pick<
    ChangeRequest,
    | 'adminComment'
    | 'financeApproved'
    | 'topManagementApproved'
    | 'status'
  >
>;
