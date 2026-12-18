import { z } from 'zod';

export const MAX_APP_SUGGESTION_TITLE_LENGTH = 120;
export const MAX_APP_SUGGESTION_BODY_LENGTH = 3000;

export const appSuggestionCategorySchema = z.enum([
  'feature',
  'usability',
  'accessibility',
  'other',
]);

export const createAppSuggestionRequestSchema = z
  .object({
    category: appSuggestionCategorySchema,
    title: z.string().trim().min(3).max(MAX_APP_SUGGESTION_TITLE_LENGTH),
    body: z.string().trim().min(10).max(MAX_APP_SUGGESTION_BODY_LENGTH),
  })
  .strict();

export const appSuggestionSchema = z.object({
  id: z.uuid(),
  submittedBy: z.uuid().nullable(),
  authorNickname: z.string().nullable(),
  authorEmail: z.email().nullable(),
  category: appSuggestionCategorySchema,
  title: z.string(),
  body: z.string(),
  createdAt: z.iso.datetime(),
});

export const createAppSuggestionResponseSchema = z.object({
  data: z.object({ id: z.uuid() }),
});

export const appSuggestionListResponseSchema = z.object({
  data: z.array(appSuggestionSchema),
});

export type CreateAppSuggestionRequest = z.infer<typeof createAppSuggestionRequestSchema>;
export type CreateAppSuggestionResponse = z.infer<typeof createAppSuggestionResponseSchema>;
export type AppSuggestionListResponse = z.infer<typeof appSuggestionListResponseSchema>;
