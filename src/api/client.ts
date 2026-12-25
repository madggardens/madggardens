import { z, type ZodType } from 'zod';
import {
  achievementsResponseSchema,
  communityAchievementProfileSchema,
  type AchievementAction,
} from '../../shared/contracts/achievements';

import {
  currentUserResponseSchema,
  deleteAccountResponseSchema,
} from '../../shared/contracts/auth';
import type { CurrentUserResponse, DeleteAccountResponse } from '../../shared/contracts/auth';
import {
  createGardenCommentResponseSchema,
  gardenCommentListResponseSchema,
  moderateCommentReportResponseSchema,
  profileResponseSchema,
  reportedCommentListResponseSchema,
  reportCommentResponseSchema,
} from '../../shared/contracts/comments';
import type {
  CreateGardenCommentRequest,
  CreateGardenCommentResponse,
  GardenCommentListResponse,
  ModerateCommentReportRequest,
  ModerateCommentReportResponse,
  ProfileResponse,
  ReportedCommentListResponse,
  ReportCommentResponse,
  UpdateProfileRequest,
} from '../../shared/contracts/comments';
import {
  appSuggestionListResponseSchema,
  createAppSuggestionResponseSchema,
} from '../../shared/contracts/app-suggestions';
import type {
  AppSuggestionListResponse,
  CreateAppSuggestionRequest,
  CreateAppSuggestionResponse,
} from '../../shared/contracts/app-suggestions';
import { apiErrorResponseSchema } from '../../shared/contracts/errors';
import {
  weatherForecastResponseSchema,
  type WeatherForecastResponse,
} from '../../shared/contracts/weather';
import {
  createGardenResponseSchema,
  gardenDetailResponseSchema,
  gardenListResponseSchema,
  adminGardenListResponseSchema,
  moderateGardenResponseSchema,
  ownerGardenListResponseSchema,
  signUploadResponseSchema,
  updateGardenResponseSchema,
  createGardenSuggestionResponseSchema,
  gardenSuggestionDetailResponseSchema,
  gardenSuggestionListResponseSchema,
  plantSearchResponseSchema,
  plantRecognitionResponseSchema,
} from '../../shared/contracts/gardens';
import type {
  CreateGardenRequest,
  CreateGardenResponse,
  GardenDetailResponse,
  GardenListResponse,
  GardenStatus,
  OwnerGardenListResponse,
  SignUploadRequest,
  SignUploadResponse,
  UpdateGardenRequest,
  ModerateGardenRequest,
  AdminUpdateGardenRequest,
  CreateGardenSuggestionRequest,
  CreateGardenSuggestionResponse,
  GardenSuggestionDetailResponse,
  GardenSuggestionListResponse,
  ModerateGardenSuggestionRequest,
  PlantSearchResponse,
} from '../../shared/contracts/gardens';

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export function createAppSuggestion(
  input: CreateAppSuggestionRequest,
  accessToken: string,
): Promise<CreateAppSuggestionResponse> {
  return apiRequest('/api/app-suggestions', createAppSuggestionResponseSchema, {
    accessToken,
    body: input,
    method: 'POST',
  });
}

export function getAdminAppSuggestions(accessToken: string): Promise<AppSuggestionListResponse> {
  return apiRequest('/api/admin/app-suggestions', appSuggestionListResponseSchema, {
    accessToken,
  });
}

export function searchPlants(query: string, signal?: AbortSignal): Promise<PlantSearchResponse> {
  const search = new URLSearchParams({ q: query });
  return apiRequest(`/api/plants?${search}`, plantSearchResponseSchema, { signal });
}

export function recognizePlant(photo: File, accessToken: string, signal: AbortSignal) {
  return apiRequest('/api/plants/recognize', plantRecognitionResponseSchema, {
    accessToken,
    method: 'POST',
    rawBody: photo,
    signal,
  });
}

type ApiRequestOptions = {
  accessToken?: string;
  body?: unknown;
  rawBody?: Blob;
  headers?: Record<string, string>;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  signal?: AbortSignal;
  refreshAchievements?: boolean;
};

export const achievementsChangedEvent = 'madggardens:achievements-changed';

async function apiRequest<T>(path: string, schema: ZodType<T>, options: ApiRequestOptions = {}) {
  const response = await fetch(path, {
    cache: 'no-store',
    method: options.method ?? 'GET',
    body:
      options.rawBody ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    signal: options.signal,
    headers: {
      Accept: 'application/json',
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(options.accessToken ? { Authorization: `Bearer ${options.accessToken}` } : {}),
      ...options.headers,
    },
  });
  const body: unknown =
    response.status === 204 ? undefined : await response.json().catch(() => null);

  if (!response.ok) {
    const parsedError = apiErrorResponseSchema.safeParse(body);
    if (parsedError.success) {
      if (
        response.status === 401 &&
        ['AUTH_INVALID', 'AUTH_REQUIRED'].includes(parsedError.data.error.code) &&
        typeof window !== 'undefined'
      ) {
        window.dispatchEvent(new Event('madggardens:auth-invalid'));
      }
      throw new ApiClientError(
        response.status,
        parsedError.data.error.code,
        parsedError.data.error.message,
        parsedError.data.error.requestId,
      );
    }

    throw new ApiClientError(
      response.status,
      'INVALID_API_RESPONSE',
      'La API ha devuelto una respuesta no válida.',
      response.headers.get('x-request-id') ?? undefined,
    );
  }

  const parsed = schema.parse(body);
  if (options.refreshAchievements && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(achievementsChangedEvent));
  }
  return parsed;
}

export function getAchievements(accessToken: string) {
  return apiRequest('/api/me/achievements', achievementsResponseSchema, { accessToken });
}

export function getCommunityAchievementProfile(id: string, accessToken: string) {
  return apiRequest(`/api/profiles/${encodeURIComponent(id)}`, communityAchievementProfileSchema, {
    accessToken,
  });
}

export function changeAchievements(input: AchievementAction, accessToken: string) {
  return apiRequest(
    '/api/me/achievements',
    z.object({ data: z.object({ changed: z.boolean() }) }),
    {
      accessToken,
      body: input,
      method: 'POST',
    },
  );
}

export function signGardenUpload(
  input: SignUploadRequest,
  accessToken: string,
): Promise<SignUploadResponse> {
  return apiRequest('/api/uploads/sign', signUploadResponseSchema, {
    accessToken,
    body: input,
    method: 'POST',
  });
}

export function createGarden(
  input: CreateGardenRequest,
  accessToken: string,
  idempotencyKey: string,
): Promise<CreateGardenResponse> {
  return apiRequest('/api/gardens', createGardenResponseSchema, {
    accessToken,
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey },
    method: 'POST',
    refreshAchievements: true,
  });
}

export function getCurrentUser(accessToken: string): Promise<CurrentUserResponse> {
  return apiRequest('/api/auth/me', currentUserResponseSchema, { accessToken });
}

export function deleteAccount(accessToken: string): Promise<DeleteAccountResponse> {
  return apiRequest('/api/account', deleteAccountResponseSchema, {
    accessToken,
    method: 'DELETE',
  });
}

export function updateProfile(
  input: UpdateProfileRequest,
  accessToken: string,
): Promise<ProfileResponse> {
  return apiRequest('/api/me/profile', profileResponseSchema, {
    accessToken,
    body: input,
    method: 'PATCH',
  });
}

export function getGardenComments(
  gardenId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<GardenCommentListResponse> {
  return apiRequest(
    `/api/gardens/${encodeURIComponent(gardenId)}/comments`,
    gardenCommentListResponseSchema,
    { accessToken, signal },
  );
}

export function createGardenComment(
  gardenId: string,
  input: CreateGardenCommentRequest,
  accessToken: string,
): Promise<CreateGardenCommentResponse> {
  return apiRequest(
    `/api/gardens/${encodeURIComponent(gardenId)}/comments`,
    createGardenCommentResponseSchema,
    { accessToken, body: input, method: 'POST', refreshAchievements: true },
  );
}

export function reportGardenComment(
  commentId: string,
  accessToken: string,
): Promise<ReportCommentResponse> {
  return apiRequest(
    `/api/comments/${encodeURIComponent(commentId)}/reports`,
    reportCommentResponseSchema,
    { accessToken, body: {}, method: 'POST' },
  );
}

export function getReportedComments(accessToken: string): Promise<ReportedCommentListResponse> {
  return apiRequest('/api/admin/comment-reports', reportedCommentListResponseSchema, {
    accessToken,
  });
}

export function moderateCommentReport(
  commentId: string,
  input: ModerateCommentReportRequest,
  accessToken: string,
): Promise<ModerateCommentReportResponse> {
  return apiRequest(
    `/api/admin/comment-reports/${encodeURIComponent(commentId)}`,
    moderateCommentReportResponseSchema,
    { accessToken, body: input, method: 'PATCH' },
  );
}

export type GardenListParameters = {
  accessToken: string;
  bounds: [number, number, number, number];
  status?: GardenStatus;
  limit?: number;
  cursor?: string;
  signal?: AbortSignal;
};

export function getGardens({
  accessToken,
  bounds,
  status,
  limit = 500,
  cursor,
  signal,
}: GardenListParameters): Promise<GardenListResponse> {
  const search = new URLSearchParams({
    bbox: bounds.join(','),
    limit: String(limit),
  });
  if (status) search.set('status', status);
  if (cursor) search.set('cursor', cursor);

  return apiRequest(`/api/gardens?${search}`, gardenListResponseSchema, { accessToken, signal });
}

export function getGarden(
  id: string,
  options: { accessToken: string; signal?: AbortSignal },
): Promise<GardenDetailResponse> {
  return apiRequest(`/api/gardens/${encodeURIComponent(id)}`, gardenDetailResponseSchema, options);
}

export function getGardenWeather(
  id: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<WeatherForecastResponse> {
  return apiRequest(
    `/api/gardens/${encodeURIComponent(id)}/weather`,
    weatherForecastResponseSchema,
    { accessToken, signal },
  );
}

export function getMyGardens(
  accessToken: string,
  options: { moderation?: 'pendiente' | 'aprobado' | 'rechazado'; cursor?: string } = {},
): Promise<OwnerGardenListResponse> {
  const search = new URLSearchParams({ limit: '50' });
  if (options.moderation) search.set('moderation', options.moderation);
  if (options.cursor) search.set('cursor', options.cursor);
  return apiRequest(`/api/me/gardens?${search}`, ownerGardenListResponseSchema, { accessToken });
}

export function updateGarden(
  id: string,
  input: UpdateGardenRequest,
  accessToken: string,
): Promise<GardenDetailResponse> {
  return apiRequest(`/api/gardens/${encodeURIComponent(id)}`, updateGardenResponseSchema, {
    accessToken,
    body: input,
    method: 'PATCH',
    refreshAchievements: true,
  });
}

export function deleteGarden(id: string, accessToken: string): Promise<undefined> {
  return apiRequest(`/api/gardens/${encodeURIComponent(id)}`, z.undefined(), {
    accessToken,
    method: 'DELETE',
  });
}

export function getAdminGardens(
  accessToken: string,
  moderation: 'pendiente' | 'aprobado' | 'rechazado' | 'all' = 'pendiente',
): Promise<OwnerGardenListResponse> {
  const search = new URLSearchParams({ moderation, limit: '50' });
  return apiRequest(`/api/admin/gardens?${search}`, adminGardenListResponseSchema, { accessToken });
}

export function updateAdminGarden(
  id: string,
  input: AdminUpdateGardenRequest,
  accessToken: string,
): Promise<GardenDetailResponse> {
  return apiRequest(`/api/admin/gardens/${encodeURIComponent(id)}`, gardenDetailResponseSchema, {
    accessToken,
    body: input,
    method: 'PATCH',
  });
}

export function deleteAdminGarden(id: string, accessToken: string): Promise<undefined> {
  return apiRequest(`/api/admin/gardens/${encodeURIComponent(id)}`, z.undefined(), {
    accessToken,
    method: 'DELETE',
  });
}

export function createGardenSuggestion(
  gardenId: string,
  input: CreateGardenSuggestionRequest,
  accessToken: string,
): Promise<CreateGardenSuggestionResponse> {
  return apiRequest(
    `/api/gardens/${encodeURIComponent(gardenId)}/suggestions`,
    createGardenSuggestionResponseSchema,
    { accessToken, body: input, method: 'POST', refreshAchievements: true },
  );
}

export function getMySuggestions(accessToken: string): Promise<GardenSuggestionListResponse> {
  return apiRequest('/api/me/suggestions', gardenSuggestionListResponseSchema, { accessToken });
}

export function getReviewableSuggestions(
  accessToken: string,
): Promise<GardenSuggestionListResponse> {
  return apiRequest('/api/me/review-suggestions', gardenSuggestionListResponseSchema, {
    accessToken,
  });
}

export function getGardenSuggestion(
  id: string,
  accessToken: string,
): Promise<GardenSuggestionDetailResponse> {
  return apiRequest(
    `/api/suggestions/${encodeURIComponent(id)}`,
    gardenSuggestionDetailResponseSchema,
    { accessToken },
  );
}

export function cancelGardenSuggestion(id: string, accessToken: string): Promise<void> {
  return apiRequest(`/api/suggestions/${encodeURIComponent(id)}`, z.undefined(), {
    accessToken,
    method: 'DELETE',
  });
}

export function moderateGardenSuggestion(
  id: string,
  input: ModerateGardenSuggestionRequest,
  accessToken: string,
): Promise<GardenSuggestionDetailResponse> {
  return apiRequest(
    `/api/suggestions/${encodeURIComponent(id)}/moderation`,
    gardenSuggestionDetailResponseSchema,
    { accessToken, body: input, method: 'PATCH' },
  );
}

export function moderateGarden(
  id: string,
  input: ModerateGardenRequest,
  accessToken: string,
): Promise<GardenDetailResponse> {
  return apiRequest(
    `/api/admin/gardens/${encodeURIComponent(id)}/moderation`,
    moderateGardenResponseSchema,
    { accessToken, body: input, method: 'PATCH' },
  );
}
