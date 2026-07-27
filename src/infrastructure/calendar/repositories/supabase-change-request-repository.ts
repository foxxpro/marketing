// src/infrastructure/calendar/repositories/supabase-change-request-repository.ts
import { SupabaseClient } from '@supabase/supabase-js';
import type {
  ChangeRequest,
  ChangeRequestStatus,
  CreateChangeRequestInput,
  UpdateChangeRequestInput,
} from '@/domain/calendar/entities/change-request';
import type { IChangeRequestRepository } from '@/domain/calendar/repositories/IChangeRequestRepository';

interface Row {
  id: string;
  campaign_id: string;
  submitted_by: string | null;
  request_details: string;
  admin_comment: string | null;
  finance_approved: boolean;
  top_management_approved: boolean;
  status: string;
  created_at: string;
  updated_at: string;
  // from join
  campaign?: { title: string } | null;
  submitter?: { full_name: string } | null;
}

const SELECT_JOINED = `
  *,
  campaign:calendar_campaigns(title),
  submitter:profiles!change_requests_submitted_by_fkey(full_name)
`;

function toEntity(row: Row): ChangeRequest {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    submittedBy: row.submitted_by,
    requestDetails: row.request_details,
    adminComment: row.admin_comment,
    financeApproved: row.finance_approved,
    topManagementApproved: row.top_management_approved,
    status: row.status as ChangeRequestStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    campaignTitle: row.campaign?.title,
    submittedByName: row.submitter?.full_name,
  };
}

export class SupabaseChangeRequestRepository implements IChangeRequestRepository {
  constructor(private readonly client: SupabaseClient) {}

  async findAll(): Promise<ChangeRequest[]> {
    const { data, error } = await this.client
      .from('change_requests')
      .select(SELECT_JOINED)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toEntity);
  }

  async findById(id: string): Promise<ChangeRequest | null> {
    const { data, error } = await this.client
      .from('change_requests')
      .select(SELECT_JOINED)
      .eq('id', id)
      .single();
    if (error) return null;
    return toEntity(data as Row);
  }

  async findPending(): Promise<ChangeRequest[]> {
    const { data, error } = await this.client
      .from('change_requests')
      .select(SELECT_JOINED)
      .in('status', ['pending', 'partial_approval'])
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toEntity);
  }

  async create(input: CreateChangeRequestInput): Promise<ChangeRequest> {
    const { data, error } = await this.client
      .from('change_requests')
      .insert({
        campaign_id: input.campaignId,
        request_details: input.requestDetails,
      })
      .select(SELECT_JOINED)
      .single();
    if (error) throw new Error(error.message);
    return toEntity(data as Row);
  }

  async update(id: string, input: UpdateChangeRequestInput): Promise<ChangeRequest> {
    const patch: Record<string, unknown> = {};
    if (input.adminComment !== undefined) patch.admin_comment = input.adminComment;
    if (input.financeApproved !== undefined) patch.finance_approved = input.financeApproved;
    if (input.topManagementApproved !== undefined)
      patch.top_management_approved = input.topManagementApproved;
    if (input.status !== undefined) patch.status = input.status;

    const { data, error } = await this.client
      .from('change_requests')
      .update(patch)
      .eq('id', id)
      .select(SELECT_JOINED)
      .single();
    if (error) throw new Error(error.message);
    return toEntity(data as Row);
  }
}
