import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  verifyUploadedPhotos: vi.fn(),
}));

vi.mock('./supabase', () => ({
  getServerSupabaseClient: () => ({ rpc: mocks.rpc }),
}));

vi.mock('./uploads', () => ({
  verifyUploadedPhotos: mocks.verifyUploadedPhotos,
}));

import { createGardenSuggestion } from './garden-suggestions';

describe('garden suggestions', () => {
  beforeEach(() => {
    mocks.rpc.mockReset();
    mocks.verifyUploadedPhotos.mockReset();
  });

  it('keeps the nullable description argument when submitting photos only', async () => {
    const photoId = '93000000-0000-4000-8000-000000000001';
    const gardenId = '93000000-0000-4000-8000-000000000002';
    const userId = '93000000-0000-4000-8000-000000000003';
    const suggestionId = '93000000-0000-4000-8000-000000000004';
    mocks.rpc.mockResolvedValue({ data: suggestionId, error: null });

    await expect(
      createGardenSuggestion(
        { id: userId, email: 'neighbour@example.test', role: 'user' },
        gardenId,
        { photoIds: [photoId] },
      ),
    ).resolves.toEqual({ data: { id: suggestionId } });

    expect(mocks.verifyUploadedPhotos).toHaveBeenCalledWith(userId, [photoId]);
    expect(mocks.rpc).toHaveBeenCalledWith('create_garden_suggestion_v2', {
      p_garden_id: gardenId,
      p_submitted_by: userId,
      p_name: null,
      p_name_present: false,
      p_description: null,
      p_description_present: false,
      p_longitude: null,
      p_latitude: null,
      p_location_present: false,
      p_status: null,
      p_status_present: false,
      p_needs: [],
      p_needs_present: false,
      p_plants_present: false,
      p_photo_ids: [photoId],
    });
  });

  it('creates a plant-only suggestion without changing the description', async () => {
    const gardenId = '93000000-0000-4000-8000-000000000012';
    const userId = '93000000-0000-4000-8000-000000000013';
    const suggestionId = '93000000-0000-4000-8000-000000000014';
    const plant = {
      taxonId: 133395,
      scientificName: 'Lavandula angustifolia',
      commonName: 'Lavanda',
      rank: 'species',
      family: 'Lamiaceae',
      sourceUrl: 'https://www.inaturalist.org/taxa/133395',
      photoUrl: null,
      photoAttribution: null,
      photoLicenseCode: null,
    };
    mocks.rpc.mockResolvedValue({ data: suggestionId, error: null });

    await expect(
      createGardenSuggestion(
        { id: userId, email: 'neighbour@example.test', role: 'user' },
        gardenId,
        { photoIds: [], plants: [plant] },
      ),
    ).resolves.toEqual({ data: { id: suggestionId } });

    expect(mocks.rpc).toHaveBeenNthCalledWith(1, 'create_garden_suggestion_v2', {
      p_garden_id: gardenId,
      p_submitted_by: userId,
      p_name: null,
      p_name_present: false,
      p_description: null,
      p_description_present: false,
      p_longitude: null,
      p_latitude: null,
      p_location_present: false,
      p_status: null,
      p_status_present: false,
      p_needs: [],
      p_needs_present: false,
      p_plants_present: true,
      p_photo_ids: [],
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, 'add_garden_suggestion_plants', {
      p_suggestion_id: suggestionId,
      p_plants: [
        {
          taxon_id: 133395,
          scientific_name: 'Lavandula angustifolia',
          common_name: 'Lavanda',
          rank: 'species',
          family: 'Lamiaceae',
          photo_url: null,
          photo_attribution: null,
          photo_license_code: null,
        },
      ],
    });
  });
});
