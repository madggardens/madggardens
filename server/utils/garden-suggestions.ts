import { z } from 'zod';

import type { ApiUser } from '../../shared/contracts/auth';
import {
  suggestionStatusSchema,
  type CreateGardenSuggestionRequest,
  type GardenSuggestionDetail,
  type GardenSuggestionListResponse,
  type ModerateGardenSuggestionRequest,
} from '../../shared/contracts/gardens';
import { processPhoto } from './admin-moderation';
import { ApiError } from './api';
import { getServerSupabaseClient } from './supabase';
import { verifyUploadedPhotos } from './uploads';
import { getGardenNeeds } from './needs';
import { addSuggestionPlants, getGardenPlants, getSuggestionPlants } from './plants';

const suggestionRowSchema = z.object({
  id: z.uuid(),
  garden_id: z.uuid(),
  garden_name: z.string(),
  status: suggestionStatusSchema,
  rejection_reason: z.string().nullable().optional(),
  photo_count: z.number().int().min(0),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
});

const reviewableSuggestionRowSchema = suggestionRowSchema.omit({ rejection_reason: true }).extend({
  submitted_by: z.uuid().nullable(),
});

const storedSuggestionSchema = z.object({
  id: z.uuid(),
  gardenId: z.uuid(),
  gardenName: z.string(),
  currentName: z.string(),
  proposedName: z.string().nullable(),
  namePresent: z.boolean(),
  currentDescription: z.string().nullable(),
  proposedDescription: z.string().nullable(),
  descriptionPresent: z.boolean(),
  currentLocation: z.object({
    type: z.literal('Point'),
    coordinates: z.tuple([z.number(), z.number()]),
  }),
  proposedLocation: z
    .object({ type: z.literal('Point'), coordinates: z.tuple([z.number(), z.number()]) })
    .nullable(),
  locationPresent: z.boolean(),
  currentStatus: z.enum(['vacio', 'en_proceso', 'plantado', 'exuberante']),
  proposedStatus: z.enum(['vacio', 'en_proceso', 'plantado', 'exuberante']).nullable(),
  statusPresent: z.boolean(),
  proposedNeeds: z.array(
    z.enum(['summer_watering', 'weed_removal', 'waste_cleanup', 'new_plants']),
  ),
  needsPresent: z.boolean(),
  plantsPresent: z.boolean(),
  status: suggestionStatusSchema,
  rejectionReason: z.string().nullable(),
  submittedBy: z.uuid().nullable(),
  canReview: z
    .boolean()
    .nullable()
    .transform((value) => value ?? false),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
  photos: z.array(
    z.object({
      id: z.uuid(),
      status: z.enum(['subida', 'procesando', 'publicada', 'fallida']),
      originalPath: z.string(),
      publicPath: z.string().nullable(),
      thumbnailPath: z.string().nullable(),
      takenOn: z.iso.date(),
    }),
  ),
});

const approvalPayloadSchema = z.object({
  suggestionId: z.uuid(),
  gardenId: z.uuid(),
  photos: z.array(z.object({ id: z.uuid(), originalPath: z.string().min(1) })).max(5),
});

const rejectionResultSchema = z.object({ originalPaths: z.array(z.string()) });
const cancellationResultSchema = z.object({ originalPaths: z.array(z.string()) });

function mapSuggestionError(error: { message: string }) {
  const messages: Record<string, string> = {
    GARDEN_NOT_PUBLIC: 'Solo se pueden sugerir cambios en jardines publicados.',
    GARDEN_PHOTO_LIMIT_EXCEEDED: 'Un jardín puede tener como máximo 50 fotografías.',
    EMPTY_SUGGESTION: 'Incluye una descripción diferente o alguna fotografía.',
    PHOTO_LIMIT_EXCEEDED: 'Cada sugerencia puede incluir como máximo cinco fotografías.',
    INVALID_PHOTOS: 'Alguna fotografía no es válida o ya está asociada.',
    INVALID_PLANTS: 'La lista de plantas no es válida.',
    INVALID_NAME: 'El nombre propuesto no es válido.',
    INVALID_GARDEN_NEEDS: 'La lista de necesidades no es válida.',
    INVALID_COORDINATES: 'La ubicación propuesta no es válida.',
    GARDEN_OUTSIDE_SERVICE_AREA: 'La ubicación propuesta debe estar dentro de Madrid.',
    GARDEN_TOO_CLOSE: 'La ubicación propuesta está demasiado cerca de otro jardín.',
    SUGGESTION_ALREADY_PENDING: 'Ya tienes una sugerencia pendiente para este jardín.',
    SUGGESTION_NOT_PENDING: 'La sugerencia ya no está pendiente.',
    SUGGESTION_REVIEW_FORBIDDEN: 'No tienes permiso para moderar esta sugerencia.',
  };
  const message = messages[error.message];
  return message ? new ApiError(409, 'VALIDATION_ERROR', message) : error;
}

function mapRows(rows: z.infer<typeof suggestionRowSchema>[]): GardenSuggestionListResponse {
  return {
    data: rows.map((row) => ({
      id: row.id,
      gardenId: row.garden_id,
      gardenName: row.garden_name,
      status: row.status,
      rejectionReason: row.rejection_reason,
      photoCount: row.photo_count,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    })),
  };
}

export async function createGardenSuggestion(
  user: ApiUser,
  gardenId: string,
  input: CreateGardenSuggestionRequest,
) {
  if (input.photoIds.length > 0) await verifyUploadedPhotos(user.id, input.photoIds);
  const client = getServerSupabaseClient();
  const { data, error } = await client.rpc('create_garden_suggestion_v2', {
    p_garden_id: gardenId,
    p_submitted_by: user.id,
    p_name: input.name ?? null,
    p_name_present: 'name' in input,
    p_description: input.description ?? null,
    p_description_present: 'description' in input,
    p_longitude: input.location?.coordinates[0] ?? null,
    p_latitude: input.location?.coordinates[1] ?? null,
    p_location_present: 'location' in input,
    p_status: input.status ?? null,
    p_status_present: 'status' in input,
    p_needs: input.needs ?? [],
    p_needs_present: 'needs' in input,
    p_plants_present: 'plants' in input,
    p_photo_ids: input.photoIds,
  });
  if (error) throw mapSuggestionError(error);
  const suggestionId = z.uuid().parse(data);
  if (input.plants && input.plants.length > 0) {
    await addSuggestionPlants(suggestionId, input.plants);
  }
  return { data: { id: suggestionId } };
}

export async function listUserSuggestions(user: ApiUser): Promise<GardenSuggestionListResponse> {
  const { data, error } = await getServerSupabaseClient().rpc('list_user_suggestions', {
    p_user_id: user.id,
    p_limit: 50,
  });
  if (error) throw error;
  return mapRows(z.array(suggestionRowSchema).parse(data));
}

export async function listReviewableSuggestions(
  user: ApiUser,
): Promise<GardenSuggestionListResponse> {
  const { data, error } = await getServerSupabaseClient().rpc('list_reviewable_suggestions', {
    p_user_id: user.id,
    p_is_admin: user.role === 'admin',
    p_limit: 50,
  });
  if (error) throw error;
  const rows = z.array(reviewableSuggestionRowSchema).parse(data);
  return mapRows(rows.map((row) => ({ ...row, rejection_reason: null })));
}

function publicPhotoUrl(path: string) {
  return getServerSupabaseClient().storage.from('garden-public').getPublicUrl(path).data.publicUrl;
}

export async function getGardenSuggestion(
  id: string,
  viewer: ApiUser,
): Promise<GardenSuggestionDetail> {
  const client = getServerSupabaseClient();
  const { data, error } = await client.rpc('get_garden_suggestion', {
    p_id: id,
    p_viewer_id: viewer.id,
    p_is_admin: viewer.role === 'admin',
  });
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'No se ha encontrado la sugerencia.');
  const suggestion = storedSuggestionSchema.parse(data);
  const [photos, currentPlants, proposedPlants, currentNeeds] = await Promise.all([
    Promise.all(
      suggestion.photos.map(async (photo) => {
        if (photo.status === 'publicada' && photo.publicPath && photo.thumbnailPath) {
          return {
            id: photo.id,
            url: publicPhotoUrl(photo.publicPath),
            thumbnailUrl: publicPhotoUrl(photo.thumbnailPath),
            takenOn: photo.takenOn,
          };
        }
        const signed = await client.storage
          .from('garden-originals')
          .createSignedUrl(photo.originalPath, 300);
        if (signed.error) throw signed.error;
        return {
          id: photo.id,
          url: signed.data.signedUrl,
          thumbnailUrl: signed.data.signedUrl,
          takenOn: photo.takenOn,
        };
      }),
    ),
    getGardenPlants(suggestion.gardenId),
    getSuggestionPlants(suggestion.id),
    getGardenNeeds(suggestion.gardenId),
  ]);
  return {
    id: suggestion.id,
    gardenId: suggestion.gardenId,
    gardenName: suggestion.gardenName,
    currentName: suggestion.currentName,
    proposedName: suggestion.proposedName,
    namePresent: suggestion.namePresent,
    currentDescription: suggestion.currentDescription,
    proposedDescription: suggestion.proposedDescription,
    descriptionPresent: suggestion.descriptionPresent,
    currentLocation: suggestion.currentLocation,
    proposedLocation: suggestion.proposedLocation,
    locationPresent: suggestion.locationPresent,
    currentStatus: suggestion.currentStatus,
    proposedStatus: suggestion.proposedStatus,
    statusPresent: suggestion.statusPresent,
    status: suggestion.status,
    rejectionReason: suggestion.rejectionReason,
    submittedBy: suggestion.submittedBy,
    canReview: suggestion.canReview,
    photos,
    currentPlants,
    proposedPlants,
    plantsPresent: suggestion.plantsPresent,
    currentNeeds,
    proposedNeeds: suggestion.proposedNeeds,
    needsPresent: suggestion.needsPresent,
    photoCount: photos.length,
    createdAt: new Date(suggestion.createdAt).toISOString(),
    updatedAt: new Date(suggestion.updatedAt).toISOString(),
  };
}

export async function cancelGardenSuggestion(id: string, user: ApiUser) {
  const client = getServerSupabaseClient();
  const { data, error } = await client.rpc('cancel_garden_suggestion', {
    p_id: id,
    p_actor_id: user.id,
  });
  if (error?.message === 'SUGGESTION_CANCEL_FORBIDDEN') {
    throw new ApiError(404, 'NOT_FOUND', 'No se ha encontrado la sugerencia.');
  }
  if (error?.message === 'SUGGESTION_NOT_CANCELLABLE') {
    throw new ApiError(
      409,
      'VALIDATION_ERROR',
      'Solo puedes cancelar una sugerencia mientras está pendiente.',
    );
  }
  if (error) throw error;

  const result = cancellationResultSchema.parse(data);
  if (result.originalPaths.length > 0) {
    const removal = await client.storage.from('garden-originals').remove(result.originalPaths);
    if (removal.error) {
      console.error(JSON.stringify({ level: 'error', event: 'suggestion_cleanup_failed', id }));
    }
  }
}

async function approveSuggestion(id: string, reviewer: ApiUser, requestId: string) {
  const client = getServerSupabaseClient();
  const begun = await client.rpc('begin_suggestion_approval', {
    p_id: id,
    p_actor_id: reviewer.id,
    p_is_admin: reviewer.role === 'admin',
  });
  if (begun.error) throw mapSuggestionError(begun.error);
  const payload = approvalPayloadSchema.parse(begun.data);
  const uploadedPaths: string[] = [];

  try {
    const processed: { id: string; publicPath: string; thumbnailPath: string }[] = [];
    for (const photo of payload.photos) {
      const original = await client.storage.from('garden-originals').download(photo.originalPath);
      if (original.error) throw original.error;
      const images = await processPhoto(Buffer.from(await original.data.arrayBuffer()));
      const publicPath = `${payload.gardenId}/suggestions/${payload.suggestionId}/${photo.id}/image.webp`;
      const thumbnailPath = `${payload.gardenId}/suggestions/${payload.suggestionId}/${photo.id}/thumbnail.webp`;
      const fullUpload = await client.storage
        .from('garden-public')
        .upload(publicPath, images.full, { contentType: 'image/webp', upsert: false });
      if (fullUpload.error) throw fullUpload.error;
      uploadedPaths.push(publicPath);
      const thumbnailUpload = await client.storage
        .from('garden-public')
        .upload(thumbnailPath, images.thumbnail, { contentType: 'image/webp', upsert: false });
      if (thumbnailUpload.error) throw thumbnailUpload.error;
      uploadedPaths.push(thumbnailPath);
      processed.push({ id: photo.id, publicPath, thumbnailPath });
    }

    const completed = await client.rpc('complete_suggestion_approval', {
      p_id: id,
      p_actor_id: reviewer.id,
      p_request_id: requestId,
      p_photo_ids: processed.map((photo) => photo.id),
      p_public_paths: processed.map((photo) => photo.publicPath),
      p_thumbnail_paths: processed.map((photo) => photo.thumbnailPath),
    });
    if (completed.error) throw completed.error;
  } catch (error) {
    if (uploadedPaths.length > 0) await client.storage.from('garden-public').remove(uploadedPaths);
    await client.rpc('fail_suggestion_approval', { p_id: id });
    if (
      typeof error === 'object' &&
      error &&
      'message' in error &&
      typeof error.message === 'string'
    ) {
      const expectedApprovalErrors = new Set([
        'GARDEN_PHOTO_LIMIT_EXCEEDED',
        'GARDEN_OUTSIDE_SERVICE_AREA',
        'GARDEN_TOO_CLOSE',
      ]);
      if (expectedApprovalErrors.has(error.message)) {
        throw mapSuggestionError({ message: error.message });
      }
    }
    throw new ApiError(
      422,
      'PROCESSING_FAILED',
      'No se han podido procesar las fotografías. La sugerencia sigue pendiente.',
    );
  }
}

async function rejectSuggestion(id: string, reviewer: ApiUser, requestId: string, reason: string) {
  const client = getServerSupabaseClient();
  const { data, error } = await client.rpc('reject_garden_suggestion', {
    p_id: id,
    p_actor_id: reviewer.id,
    p_is_admin: reviewer.role === 'admin',
    p_request_id: requestId,
    p_reason: reason,
  });
  if (error) throw mapSuggestionError(error);
  const result = rejectionResultSchema.parse(data);
  if (result.originalPaths.length > 0) {
    const removal = await client.storage.from('garden-originals').remove(result.originalPaths);
    if (removal.error) {
      console.error(JSON.stringify({ level: 'error', event: 'suggestion_cleanup_failed', id }));
    }
  }
}

export async function moderateGardenSuggestion(
  id: string,
  reviewer: ApiUser,
  requestId: string,
  input: ModerateGardenSuggestionRequest,
) {
  if (input.moderation === 'aprobada') {
    await approveSuggestion(id, reviewer, requestId);
  } else {
    await rejectSuggestion(id, reviewer, requestId, input.rejectionReason);
  }
}
