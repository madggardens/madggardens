import { assertBodySize } from 'h3';
import sharp from 'sharp';
import { z } from 'zod';

import { ApiError, defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';
import { searchPlants } from '../../utils/plants';

const maxBytes = 10 * 1024 * 1024;
const identificationSchema = z.object({
  results: z.array(
    z.object({
      species: z.object({ scientificNameWithoutAuthor: z.string().trim().min(2).max(80) }),
    }),
  ),
});

export default defineApiHandler(
  async (event) => {
    await getAuthenticatedUser(event);
    const key = process.env.PLANTNET_API_KEY?.trim();
    if (!key)
      throw new ApiError(503, 'INTERNAL_ERROR', 'El reconocimiento de plantas no está disponible.');

    const type = event.req.headers.get('content-type');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(type ?? '')) {
      throw new ApiError(415, 'VALIDATION_ERROR', 'Selecciona una fotografía JPEG, PNG o WebP.');
    }
    try {
      await assertBodySize(event, maxBytes);
    } catch {
      throw new ApiError(413, 'VALIDATION_ERROR', 'La fotografía supera los 10 MiB.');
    }
    let image: Buffer<ArrayBuffer>;
    try {
      image = await sharp(await event.req.arrayBuffer(), { limitInputPixels: 100_000_000 })
        .autoOrient()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .jpeg()
        .toBuffer();
    } catch {
      throw new ApiError(400, 'VALIDATION_ERROR', 'No se ha podido abrir la fotografía.');
    }

    const url = new URL('https://my-api.plantnet.org/v2/identify/all');
    url.searchParams.set('api-key', key);
    const form = new FormData();
    form.set('images', new Blob([image], { type: 'image/jpeg' }), 'planta.jpg');
    form.set('organs', 'auto');

    let species: string | undefined;
    try {
      const response = await fetch(url, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status === 429) {
        throw new ApiError(
          429,
          'RATE_LIMITED',
          'Pl@ntNet ha alcanzado su cuota de consultas. Prueba más tarde.',
        );
      }
      if (response.status !== 404) {
        if (!response.ok) throw new Error();
        const identification = identificationSchema.parse(await response.json());
        species = identification.results[0]?.species.scientificNameWithoutAuthor;
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        502,
        'INTERNAL_ERROR',
        'No se ha podido consultar Pl@ntNet. Inténtalo más tarde.',
      );
    }
    if (!species)
      throw new ApiError(404, 'NOT_FOUND', 'No se ha reconocido una planta en la fotografía.');

    const { data } = await searchPlants(species);
    const scientificName = species.toLowerCase();
    const speciesMatches = data.filter((candidate) =>
      ['species', 'hybrid'].includes(candidate.rank),
    );
    const plant =
      speciesMatches.find(
        (candidate) => candidate.scientificName.toLowerCase() === scientificName,
      ) ??
      speciesMatches.find(
        (candidate) =>
          candidate.rank === 'hybrid' &&
          candidate.scientificName.toLowerCase().replace(/\s*×\s*/g, ' ') ===
            scientificName.replace(/\s*×\s*/g, ' '),
      );
    if (!plant) {
      throw new ApiError(404, 'NOT_FOUND', `No se ha encontrado ${species} en iNaturalist.`);
    }
    return { data: plant };
  },
  {
    headers: { 'cache-control': 'private, no-store' },
    rateLimit: {
      namespace: 'recognize-plant',
      limit: 20,
      windowSeconds: 86400,
      identity: 'authorization',
    },
  },
);
