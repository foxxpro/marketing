// src/domain/calendar/entities/calendar-comment.ts

export type CommentEntityType = 'campaign' | 'change_request';

export interface CalendarComment {
  id: string;
  entityType: CommentEntityType;
  entityId: string;
  userId: string | null;
  commentText: string;
  createdAt: string;
  // Joined
  userName?: string;
}

export type CreateCommentInput = Pick<
  CalendarComment,
  'entityType' | 'entityId' | 'commentText'
>;
