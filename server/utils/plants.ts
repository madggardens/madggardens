import { z } from 'zod';

import {
  gardenPlantSchema,
  type GardenPlant,
  type PlantSearchResponse,
} from '../../shared/contracts/gardens';
import type { Json } from '../types/database';
import { ApiError } from './api';
import { getServerSupabaseClient } from './supabase';

const INATURALIST_API = 'https://api.inaturalist.org/v1';
const PLANTAE_TAXON_ID = 47126;
const SPAIN_PLACE_ID = 6774;
const CACHE_DURATION_MS = 10 * 60 * 1000;

const plantRowSchema = z.object({
  taxon_id: z.number().int().positive(),
  scientific_name: z.string(),
  common_name: z.string().nullable(),
  rank: z.string(),
  family: z.string().nullable(),
  photo_url: z.string().nullable(),
  photo_attribution: z.string().nullable(),
  photo_license_code: z.string().nullable(),
});

const inaturalistPhotoSchema = z.object({
  square_url: z.url(),
  attribution: z.string().trim().min(1).max(500),
  license_code: z.string().trim().min(1).max(50).nullable(),
});

const autocompleteResponseSchema = z.object({
  results: z.array(
    z.object({
      id: z.number().int().positive(),
      name: z.string(),
      preferred_common_name: z.string().nullable().optional(),
      rank: z.string(),
    }),
  ),
});

const taxonDetailResponseSchema = z.object({
  results: z.array(
    z.object({
      id: z.number().int().positive(),
      name: z.string(),
      preferred_common_name: z.string().nullable().optional(),
      rank: z.string(),
      ancestors: z
        .array(
          z.object({
            name: z.string(),
            rank: z.string(),
          }),
        )
        .default([]),
      default_photo: inaturalistPhotoSchema.nullable().optional(),
    }),
  ),
});

const searchCache = new Map<string, { expiresAt: number; response: PlantSearchResponse }>();

function sourceUrl(taxonId: number) {
  return `https://www.inaturalist.org/taxa/${taxonId}`;
}

function mapPlantRow(row: z.infer<typeof plantRowSchema>): GardenPlant {
  return gardenPlantSchema.parse({
    taxonId: row.taxon_id,
    scientificName: row.scientific_name,
    commonName: row.common_name,
    rank: row.rank,
    family: row.family,
    sourceUrl: sourceUrl(row.taxon_id),
    photoUrl: row.photo_url,
    photoAttribution: row.photo_attribution,
    photoLicenseCode: row.photo_license_code,
  });
}

export function plantDatabasePayload(plants: GardenPlant[]): Json {
  return plants.map((plant) => ({
    taxon_id: plant.taxonId,
    scientific_name: plant.scientificName,
    common_name: plant.commonName,
    rank: plant.rank,
    family: plant.family,
    photo_url: plant.photoUrl,
    photo_attribution: plant.photoAttribution,
    photo_license_code: plant.photoLicenseCode,
  }));
}

export async function replaceGardenPlants(gardenId: string, plants: GardenPlant[]) {
  const { data, error } = await getServerSupabaseClient().rpc('replace_garden_plants', {
    p_garden_id: gardenId,
    p_plants: plantDatabasePayload(plants),
  });
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'No se ha encontrado el jardín.');
}

export async function addSuggestionPlants(suggestionId: string, plants: GardenPlant[]) {
  if (plants.length === 0) return;
  const { data, error } = await getServerSupabaseClient().rpc('add_garden_suggestion_plants', {
    p_suggestion_id: suggestionId,
    p_plants: plantDatabasePayload(plants),
  });
  if (error) throw error;
  if (!data) throw new ApiError(409, 'VALIDATION_ERROR', 'La sugerencia ya no está pendiente.');
}

export async function getGardenPlants(gardenId: string): Promise<GardenPlant[]> {
  const { data, error } = await getServerSupabaseClient().rpc('get_garden_plants', {
    p_garden_id: gardenId,
  });
  if (error) throw error;
  return z.array(plantRowSchema).parse(data).map(mapPlantRow);
}

export async function getSuggestionPlants(suggestionId: string): Promise<GardenPlant[]> {
  const { data, error } = await getServerSupabaseClient().rpc('get_suggestion_plants', {
    p_suggestion_id: suggestionId,
  });
  if (error) throw error;
  return z.array(plantRowSchema).parse(data).map(mapPlantRow);
}

async function fetchInaturalist(path: string) {
  const response = await fetch(`${INATURALIST_API}${path}`, {
    headers: {
      accept: 'application/json',
      'user-agent': 'MadG Gardens/0.1 (plant catalogue integration)',
    },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`iNaturalist responded with ${response.status}`);
  return response.json();
}

export async function searchPlants(query: string): Promise<PlantSearchResponse> {
  const normalized = query.trim().replace(/\s+/g, ' ');
  if (normalized.length < 2 || normalized.length > 80) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Escribe entre 2 y 80 caracteres.');
  }
  const cacheKey = normalized.toLocaleLowerCase('es');
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.response;

  try {
    const parameters = new URLSearchParams({
      q: normalized,
      taxon_id: String(PLANTAE_TAXON_ID),
      locale: 'es',
      preferred_place_id: String(SPAIN_PLACE_ID),
      per_page: '8',
    });
    const autocomplete = autocompleteResponseSchema.parse(
      await fetchInaturalist(`/taxa/autocomplete?${parameters}`),
    );
    if (autocomplete.results.length === 0) return { data: [] };

    const ids = autocomplete.results.map((taxon) => taxon.id).join(',');
    const details = taxonDetailResponseSchema.parse(
      await fetchInaturalist(`/taxa/${ids}?locale=es&preferred_place_id=${SPAIN_PLACE_ID}`),
    );
    const detailsById = new Map(details.results.map((taxon) => [taxon.id, taxon]));
    const response: PlantSearchResponse = {
      data: autocomplete.results.map((match) => {
        const detail = detailsById.get(match.id);
        const family =
          detail?.ancestors.find((ancestor) => ancestor.rank === 'family')?.name ?? null;
        const licensedPhoto =
          detail?.default_photo?.license_code?.toLocaleLowerCase().startsWith('cc') === true
            ? detail.default_photo
            : null;
        return gardenPlantSchema.parse({
          taxonId: match.id,
          scientificName: detail?.name ?? match.name,
          commonName: detail?.preferred_common_name ?? match.preferred_common_name ?? null,
          rank: detail?.rank ?? match.rank,
          family,
          sourceUrl: sourceUrl(match.id),
          photoUrl: licensedPhoto?.square_url ?? null,
          photoAttribution: licensedPhoto?.attribution ?? null,
          photoLicenseCode: licensedPhoto?.license_code ?? null,
        });
      }),
    };
    searchCache.set(cacheKey, { expiresAt: Date.now() + CACHE_DURATION_MS, response });
    return response;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      502,
      'INTERNAL_ERROR',
      'No se ha podido consultar iNaturalist. Inténtalo de nuevo en unos segundos.',
    );
  }
}
