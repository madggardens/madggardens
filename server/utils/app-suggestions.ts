import { z } from 'zod';

import type { ApiUser } from '../../shared/contracts/auth';
import type {
  AppSuggestionListResponse,
  CreateAppSuggestionRequest,
} from '../../shared/contracts/app-suggestions';
import { appSuggestionCategorySchema } from '../../shared/contracts/app-suggestions';
import { getServerSupabaseClient } from './supabase';

const appSuggestionRowSchema = z.object({
  id: z.uuid(),
  submitted_by: z.uuid().nullable(),
  author_nickname: z.string().nullable(),
  author_email: z.email().nullable(),
  category: appSuggestionCategorySchema,
  title: z.string(),
  body: z.string(),
  created_at: z.string(),
});

export async function createAppSuggestion(user: ApiUser, input: CreateAppSuggestionRequest) {
  const { data, error } = await getServerSupabaseClient().rpc('create_app_suggestion', {
    p_submitted_by: user.id,
    p_category: input.category,
    p_title: input.title,
    p_body: input.body,
  });
  if (error) throw error;
  return z.uuid().parse(data);
}

export async function listAppSuggestions(): Promise<AppSuggestionListResponse['data']> {
  const { data, error } = await getServerSupabaseClient().rpc('list_app_suggestions', {
    p_limit: 100,
  });
  if (error) throw error;
  return z
    .array(appSuggestionRowSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      submittedBy: row.submitted_by,
      authorNickname: row.author_nickname,
      authorEmail: row.author_email,
      category: row.category,
      title: row.title,
      body: row.body,
      createdAt: new Date(row.created_at).toISOString(),
    }));
}
