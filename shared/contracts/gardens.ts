import { z } from 'zod';

export const MAX_GARDEN_PHOTOS = 50;
export const MAX_SUGGESTION_PHOTOS = 5;
export const MAX_GARDEN_PLANTS = 30;
export const MAX_SUGGESTION_PLANTS = 10;
export const MAX_GARDEN_NEEDS = 4;

export const gardenStatusSchema = z.enum(['vacio', 'en_proceso', 'plantado', 'exuberante']);
export const moderationStatusSchema = z.enum(['pendiente', 'aprobado', 'rechazado']);
export const gardenSlugSchema = z
  .string()
  .max(80)
  .regex(/^[a-z]+-[a-z]+-[a-z]+$/);
export const gardenReferenceSchema = z.union([z.uuid(), gardenSlugSchema]);
export const gardenNeedSchema = z.enum([
  'summer_watering',
  'weed_removal',
  'waste_cleanup',
  'new_plants',
]);

export const geoPointSchema = z.object({
  type: z.literal('Point'),
  coordinates: z.tuple([
    z.number().finite().min(-180).max(180),
    z.number().finite().min(-90).max(90),
  ]),
});

export const gardenSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  location: geoPointSchema,
  status: gardenStatusSchema,
  thumbnailUrl: z.url().nullable(),
  createdAt: z.iso.datetime(),
});

export const gardenListResponseSchema = z.object({
  data: z.array(gardenSummarySchema),
  page: z.object({ nextCursor: z.string().nullable() }),
});

export const gardenPhotoSchema = z.object({
  id: z.uuid(),
  url: z.url(),
  thumbnailUrl: z.url(),
  takenOn: z.iso.date(),
});

export const gardenPlantSchema = z.object({
  taxonId: z.number().int().positive(),
  scientificName: z.string().trim().min(1).max(200),
  commonName: z.string().trim().min(1).max(200).nullable(),
  rank: z.string().trim().min(1).max(50),
  family: z.string().trim().min(1).max(200).nullable(),
  sourceUrl: z.url(),
  photoUrl: z.url().nullable().default(null),
  photoAttribution: z.string().trim().min(1).max(500).nullable().default(null),
  photoLicenseCode: z.string().trim().min(1).max(50).nullable().default(null),
});

export const plantSearchResponseSchema = z.object({
  data: z.array(gardenPlantSchema).max(10),
});

export const plantRecognitionResponseSchema = z.object({ data: gardenPlantSchema });

export const plantSearchRequestSchema = z.object({
  q: z.string().trim().min(2).max(80),
});

export const gardenDetailSchema = z.object({
  id: z.uuid(),
  slug: gardenSlugSchema.optional(),
  name: z.string(),
  description: z.string().nullable(),
  location: geoPointSchema,
  status: gardenStatusSchema,
  moderation: moderationStatusSchema,
  rejectionReason: z.string().nullable(),
  photos: z.array(gardenPhotoSchema),
  plants: z.array(gardenPlantSchema).max(MAX_GARDEN_PLANTS),
  needs: z.array(gardenNeedSchema).max(MAX_GARDEN_NEEDS),
  isOwner: z.boolean(),
  isAdmin: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const gardenDetailResponseSchema = z.object({
  data: gardenDetailSchema,
});

export const gardenListRequestSchema = z.object({
  bbox: z.string().meta({ example: '-3.76,40.37,-3.64,40.46' }),
  status: gardenStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  cursor: z.string().optional(),
});

export const gardenIdParamsSchema = z.object({
  id: z.uuid(),
});

export const createGardenRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000).nullable().optional(),
    location: geoPointSchema,
    status: gardenStatusSchema,
    photoIds: z.array(z.uuid()).min(1).max(5),
    plants: z.array(gardenPlantSchema).max(MAX_GARDEN_PLANTS).default([]),
    needs: z.array(gardenNeedSchema).max(MAX_GARDEN_NEEDS).default([]),
  })
  .strict();

export const createGardenResponseSchema = z.object({
  data: z.object({
    id: z.uuid(),
    replayed: z.boolean(),
  }),
});

export const signUploadRequestSchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    sizeBytes: z
      .number()
      .int()
      .min(1)
      .max(10 * 1024 * 1024),
    takenOn: z.iso.date().optional(),
  })
  .strict();

export const signUploadResponseSchema = z.object({
  data: z.object({
    path: z.string(),
    token: z.string(),
    photoId: z.uuid(),
    expiresAt: z.iso.datetime(),
  }),
});

export const ownerGardenSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  status: gardenStatusSchema,
  moderation: moderationStatusSchema,
  rejectionReason: z.string().nullable(),
  location: geoPointSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const ownerGardenListResponseSchema = z.object({
  data: z.array(ownerGardenSummarySchema),
  page: z.object({ nextCursor: z.string().nullable() }),
});

export const ownerGardenListRequestSchema = z.object({
  moderation: moderationStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  cursor: z.string().optional(),
});

export const updateGardenRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    location: geoPointSchema.optional(),
    status: gardenStatusSchema.optional(),
    photoIds: z.array(z.uuid()).min(1).max(5).optional(),
    needs: z.array(gardenNeedSchema).max(MAX_GARDEN_NEEDS).optional(),
    plants: z.array(gardenPlantSchema).max(MAX_GARDEN_PLANTS).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Envía al menos un campo para actualizar.');

export const updateGardenResponseSchema = gardenDetailResponseSchema;

export const adminGardenListResponseSchema = ownerGardenListResponseSchema;

export const adminGardenListRequestSchema = z.object({
  moderation: moderationStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  cursor: z.string().optional(),
});

export const adminUpdateGardenRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    location: geoPointSchema.optional(),
    status: gardenStatusSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Envía al menos un campo para actualizar.');

export const suggestionStatusSchema = z.enum(['pendiente', 'procesando', 'aprobada', 'rechazada']);

export const createGardenSuggestionRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    location: geoPointSchema.optional(),
    status: gardenStatusSchema.optional(),
    photoIds: z.array(z.uuid()).max(MAX_SUGGESTION_PHOTOS).default([]),
    plants: z.array(gardenPlantSchema).max(MAX_GARDEN_PLANTS).optional(),
    needs: z.array(gardenNeedSchema).max(MAX_GARDEN_NEEDS).optional(),
  })
  .strict()
  .refine(
    (value) =>
      'name' in value ||
      'description' in value ||
      'location' in value ||
      'status' in value ||
      'plants' in value ||
      'needs' in value ||
      value.photoIds.length > 0,
    'Incluye al menos un cambio.',
  );

export const gardenSuggestionSummarySchema = z.object({
  id: z.uuid(),
  gardenId: z.uuid(),
  gardenName: z.string(),
  status: suggestionStatusSchema,
  rejectionReason: z.string().nullable().optional(),
  photoCount: z.number().int().min(0).max(5),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const gardenSuggestionListResponseSchema = z.object({
  data: z.array(gardenSuggestionSummarySchema),
});

export const gardenSuggestionDetailSchema = gardenSuggestionSummarySchema.extend({
  currentName: z.string(),
  proposedName: z.string().nullable(),
  namePresent: z.boolean(),
  currentDescription: z.string().nullable(),
  proposedDescription: z.string().nullable(),
  descriptionPresent: z.boolean(),
  currentLocation: geoPointSchema,
  proposedLocation: geoPointSchema.nullable(),
  locationPresent: z.boolean(),
  currentStatus: gardenStatusSchema,
  proposedStatus: gardenStatusSchema.nullable(),
  statusPresent: z.boolean(),
  submittedBy: z.uuid().nullable(),
  canReview: z.boolean(),
  photos: z.array(gardenPhotoSchema),
  currentPlants: z.array(gardenPlantSchema).max(MAX_GARDEN_PLANTS),
  proposedPlants: z.array(gardenPlantSchema).max(MAX_GARDEN_PLANTS),
  plantsPresent: z.boolean(),
  currentNeeds: z.array(gardenNeedSchema).max(MAX_GARDEN_NEEDS),
  proposedNeeds: z.array(gardenNeedSchema).max(MAX_GARDEN_NEEDS),
  needsPresent: z.boolean(),
});

export const gardenSuggestionDetailResponseSchema = z.object({
  data: gardenSuggestionDetailSchema,
});

export const createGardenSuggestionResponseSchema = z.object({
  data: z.object({ id: z.uuid() }),
});

export const moderateGardenSuggestionRequestSchema = z.discriminatedUnion('moderation', [
  z.object({ moderation: z.literal('aprobada') }).strict(),
  z
    .object({
      moderation: z.literal('rechazada'),
      rejectionReason: z.string().trim().min(1).max(500),
    })
    .strict(),
]);

export const moderateGardenRequestSchema = z.discriminatedUnion('moderation', [
  z.object({ moderation: z.literal('aprobado') }).strict(),
  z
    .object({
      moderation: z.literal('rechazado'),
      rejectionReason: z.string().trim().min(1).max(500),
    })
    .strict(),
]);

export const moderateGardenResponseSchema = gardenDetailResponseSchema;

export type GardenStatus = z.infer<typeof gardenStatusSchema>;
export type GardenNeed = z.infer<typeof gardenNeedSchema>;
export type GardenSummary = z.infer<typeof gardenSummarySchema>;
export type GardenListResponse = z.infer<typeof gardenListResponseSchema>;
export type GardenDetail = z.infer<typeof gardenDetailSchema>;
export type GardenPlant = z.infer<typeof gardenPlantSchema>;
export type PlantSearchResponse = z.infer<typeof plantSearchResponseSchema>;
export type GardenDetailResponse = z.infer<typeof gardenDetailResponseSchema>;
export type CreateGardenRequest = z.infer<typeof createGardenRequestSchema>;
export type CreateGardenResponse = z.infer<typeof createGardenResponseSchema>;
export type SignUploadRequest = z.infer<typeof signUploadRequestSchema>;
export type SignUploadResponse = z.infer<typeof signUploadResponseSchema>;
export type OwnerGardenSummary = z.infer<typeof ownerGardenSummarySchema>;
export type OwnerGardenListResponse = z.infer<typeof ownerGardenListResponseSchema>;
export type UpdateGardenRequest = z.infer<typeof updateGardenRequestSchema>;
export type ModerateGardenRequest = z.infer<typeof moderateGardenRequestSchema>;
export type AdminUpdateGardenRequest = z.infer<typeof adminUpdateGardenRequestSchema>;
export type GardenSuggestionStatus = z.infer<typeof suggestionStatusSchema>;
export type CreateGardenSuggestionRequest = z.infer<typeof createGardenSuggestionRequestSchema>;
export type GardenSuggestionSummary = z.infer<typeof gardenSuggestionSummarySchema>;
export type GardenSuggestionListResponse = z.infer<typeof gardenSuggestionListResponseSchema>;
export type GardenSuggestionDetail = z.infer<typeof gardenSuggestionDetailSchema>;
export type GardenSuggestionDetailResponse = z.infer<typeof gardenSuggestionDetailResponseSchema>;
export type CreateGardenSuggestionResponse = z.infer<typeof createGardenSuggestionResponseSchema>;
export type ModerateGardenSuggestionRequest = z.infer<typeof moderateGardenSuggestionRequestSchema>;
