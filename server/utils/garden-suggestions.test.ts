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
    expect(mocks.rpc).toHaveBeenCalledWith('create_garden_suggestion', {
      p_garden_id: gardenId,
      p_submitted_by: userId,
      p_description: null,
      p_description_present: false,
      p_photo_ids: [photoId],
    });
  });
});
