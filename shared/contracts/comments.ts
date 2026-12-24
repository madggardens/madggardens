import { z } from 'zod';
import { achievementBadgeSchema } from './achievements';

export const MAX_COMMENT_LENGTH = 1500;
export const MAX_NICKNAME_LENGTH = 30;
export const commentIdParamsSchema = z.object({ id: z.uuid() });

export const nicknameSchema = z
  .string()
  .trim()
  .min(2, 'El nick debe tener al menos 2 caracteres.')
  .max(MAX_NICKNAME_LENGTH, `El nick puede tener como máximo ${MAX_NICKNAME_LENGTH} caracteres.`)
  .regex(
    /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u,
    'Usa letras, números, espacios, puntos, guiones o guiones bajos.',
  );

export const gardenCommentSchema = z.object({
  id: z.uuid(),
  gardenId: z.uuid(),
  parentCommentId: z.uuid().nullable(),
  authorId: z.uuid().nullable(),
  nickname: z.string(),
  featuredAchievement: achievementBadgeSchema.nullable().optional(),
  body: z.string().max(MAX_COMMENT_LENGTH),
  createdAt: z.iso.datetime(),
  isOwn: z.boolean(),
  reportedByViewer: z.boolean(),
});

export const gardenCommentListResponseSchema = z.object({ data: z.array(gardenCommentSchema) });
export const createGardenCommentRequestSchema = z.object({
  body: z.string().trim().min(1).max(MAX_COMMENT_LENGTH),
  parentCommentId: z.uuid().optional(),
});
export const createGardenCommentResponseSchema = z.object({ data: gardenCommentSchema });
export const updateProfileRequestSchema = z.object({ nickname: nicknameSchema });
export const profileResponseSchema = z.object({ data: z.object({ nickname: nicknameSchema }) });
export const reportCommentResponseSchema = z.object({ data: z.object({ reported: z.boolean() }) });

export const reportedCommentSchema = z.object({
  commentId: z.uuid(),
  gardenId: z.uuid(),
  gardenName: z.string(),
  authorNickname: z.string(),
  body: z.string(),
  commentCreatedAt: z.iso.datetime(),
  reportCount: z.number().int().positive(),
  firstReportedAt: z.iso.datetime(),
});
export const reportedCommentListResponseSchema = z.object({
  data: z.array(reportedCommentSchema),
});
export const moderateCommentReportRequestSchema = z.object({
  action: z.enum(['dismiss', 'remove']),
});
export const moderateCommentReportResponseSchema = z.object({
  data: z.object({ resolved: z.literal(true) }),
});

export type GardenComment = z.infer<typeof gardenCommentSchema>;
export type GardenCommentListResponse = z.infer<typeof gardenCommentListResponseSchema>;
export type CreateGardenCommentRequest = z.infer<typeof createGardenCommentRequestSchema>;
export type CreateGardenCommentResponse = z.infer<typeof createGardenCommentResponseSchema>;
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;
export type ProfileResponse = z.infer<typeof profileResponseSchema>;
export type ReportCommentResponse = z.infer<typeof reportCommentResponseSchema>;
export type ReportedCommentListResponse = z.infer<typeof reportedCommentListResponseSchema>;
export type ModerateCommentReportRequest = z.infer<typeof moderateCommentReportRequestSchema>;
export type ModerateCommentReportResponse = z.infer<typeof moderateCommentReportResponseSchema>;
