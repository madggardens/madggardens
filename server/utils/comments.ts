import { z } from 'zod';

import type {
  GardenComment,
  ModerateCommentReportRequest,
  ReportedCommentListResponse,
} from '../../shared/contracts/comments';
import { nicknameSchema } from '../../shared/contracts/comments';
import type { ApiUser } from '../../shared/contracts/auth';
import { ApiError } from './api';
import { getFeaturedAchievements } from './achievements';
import { getServerSupabaseClient } from './supabase';

const commentRowSchema = z.object({
  id: z.uuid(),
  garden_id: z.uuid(),
  parent_comment_id: z.uuid().nullable(),
  author_id: z.uuid().nullable(),
  nickname: z.string(),
  body: z.string(),
  created_at: z.string(),
  is_own: z.boolean(),
  reported_by_viewer: z.boolean(),
});

const reportedRowSchema = z.object({
  comment_id: z.uuid(),
  garden_id: z.uuid(),
  garden_name: z.string(),
  author_nickname: z.string(),
  body: z.string(),
  comment_created_at: z.string(),
  report_count: z.number().int(),
  first_reported_at: z.string(),
});

function mapComment(row: z.infer<typeof commentRowSchema>): GardenComment {
  return {
    id: row.id,
    gardenId: row.garden_id,
    parentCommentId: row.parent_comment_id,
    authorId: row.author_id,
    nickname: row.nickname,
    body: row.body,
    createdAt: new Date(row.created_at).toISOString(),
    isOwn: row.is_own,
    reportedByViewer: row.reported_by_viewer,
  };
}

export async function getUserNickname(userId: string) {
  const { data, error } = await getServerSupabaseClient().rpc('get_user_nickname', {
    p_user_id: userId,
  });
  if (error) throw error;
  return data ? nicknameSchema.parse(data) : null;
}

export async function setUserNickname(userId: string, nickname: string) {
  const { data, error } = await getServerSupabaseClient().rpc('set_user_nickname', {
    p_user_id: userId,
    p_nickname: nickname,
  });
  if (error?.code === '23505') {
    throw new ApiError(409, 'VALIDATION_ERROR', 'Ese nick ya está siendo utilizado.');
  }
  if (error) throw error;
  return nicknameSchema.parse(data);
}

export async function listGardenComments(gardenId: string, viewer: ApiUser) {
  const { data, error } = await getServerSupabaseClient().rpc('list_garden_comments', {
    p_garden_id: gardenId,
    p_viewer_id: viewer.id,
    p_is_admin: viewer.role === 'admin',
  });
  if (error) throw error;
  const comments = z.array(commentRowSchema).parse(data).map(mapComment);
  const badges = await getFeaturedAchievements(
    comments.flatMap(({ authorId }) => (authorId ? [authorId] : [])),
  );
  return comments.map((comment) => ({
    ...comment,
    featuredAchievement: comment.authorId ? (badges.get(comment.authorId) ?? null) : null,
  }));
}

export async function createGardenComment(
  gardenId: string,
  user: ApiUser,
  body: string,
  parentCommentId?: string,
) {
  const client = getServerSupabaseClient();
  const { data: id, error } = await client.rpc('create_garden_comment', {
    p_garden_id: gardenId,
    p_author_id: user.id,
    p_body: body,
    p_parent_comment_id: parentCommentId ?? null,
  });
  if (error?.message === 'NICKNAME_REQUIRED') {
    throw new ApiError(409, 'VALIDATION_ERROR', 'Elige un nick antes de comentar.');
  }
  if (error?.message === 'GARDEN_NOT_PUBLIC') {
    throw new ApiError(409, 'VALIDATION_ERROR', 'Solo se puede comentar en jardines publicados.');
  }
  if (error?.message === 'COMMENT_PARENT_NOT_FOUND') {
    throw new ApiError(404, 'NOT_FOUND', 'El comentario al que intentas responder ya no existe.');
  }
  if (error?.message === 'NESTED_REPLY_NOT_ALLOWED') {
    throw new ApiError(409, 'VALIDATION_ERROR', 'Solo se permite un nivel de respuestas.');
  }
  if (error) throw error;
  const comments = await listGardenComments(gardenId, user);
  const created = comments.find((comment) => comment.id === id);
  if (!created) throw new Error('Created comment is not visible.');
  return created;
}

export async function reportGardenComment(commentId: string, user: ApiUser) {
  const { data, error } = await getServerSupabaseClient().rpc('report_garden_comment', {
    p_comment_id: commentId,
    p_reported_by: user.id,
  });
  if (error?.message === 'SELF_REPORT') {
    throw new ApiError(409, 'VALIDATION_ERROR', 'No puedes denunciar tu propio comentario.');
  }
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'No se ha encontrado el comentario.');
  return true;
}

export async function listReportedComments(): Promise<ReportedCommentListResponse['data']> {
  const { data, error } = await getServerSupabaseClient().rpc('list_reported_garden_comments');
  if (error) throw error;
  return z
    .array(reportedRowSchema)
    .parse(data)
    .map((row) => ({
      commentId: row.comment_id,
      gardenId: row.garden_id,
      gardenName: row.garden_name,
      authorNickname: row.author_nickname,
      body: row.body,
      commentCreatedAt: new Date(row.comment_created_at).toISOString(),
      reportCount: row.report_count,
      firstReportedAt: new Date(row.first_reported_at).toISOString(),
    }));
}

export async function moderateCommentReports(
  commentId: string,
  moderator: ApiUser,
  input: ModerateCommentReportRequest,
) {
  const { data, error } = await getServerSupabaseClient().rpc('moderate_garden_comment_reports', {
    p_comment_id: commentId,
    p_moderator_id: moderator.id,
    p_action: input.action,
  });
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'La denuncia ya no está pendiente.');
}
