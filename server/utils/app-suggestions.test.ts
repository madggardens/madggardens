import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('./supabase', () => ({
  getServerSupabaseClient: () => ({ rpc: mocks.rpc }),
}));

import { createAppSuggestion, listAppSuggestions } from './app-suggestions';

const user = {
  id: '97000000-0000-4000-8000-000000000001',
  email: 'suggestions@example.test',
  role: 'user' as const,
};

describe('app suggestions', () => {
  beforeEach(() => mocks.rpc.mockReset());

  it('creates a suggestion for the authenticated user', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: '97000000-0000-4000-8000-000000000010',
      error: null,
    });

    await expect(
      createAppSuggestion(user, {
        category: 'feature',
        title: 'Recordatorios de riego',
        body: 'Me gustaría recibir recordatorios para los jardines que sigo.',
      }),
    ).resolves.toBe('97000000-0000-4000-8000-000000000010');
    expect(mocks.rpc).toHaveBeenCalledWith('create_app_suggestion', {
      p_submitted_by: user.id,
      p_category: 'feature',
      p_title: 'Recordatorios de riego',
      p_body: 'Me gustaría recibir recordatorios para los jardines que sigo.',
    });
  });

  it('maps the administrative list and normalizes its timestamp', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [
        {
          id: '97000000-0000-4000-8000-000000000010',
          submitted_by: user.id,
          author_nickname: 'Vecina con ideas',
          author_email: 'suggestions@example.test',
          category: 'accessibility',
          title: 'Mejor contraste',
          body: 'Algunos textos podrían tener más contraste sobre el fondo.',
          created_at: '2026-12-18T10:20:30.123456+00:00',
        },
      ],
      error: null,
    });

    await expect(listAppSuggestions()).resolves.toEqual([
      {
        id: '97000000-0000-4000-8000-000000000010',
        submittedBy: user.id,
        authorNickname: 'Vecina con ideas',
        authorEmail: 'suggestions@example.test',
        category: 'accessibility',
        title: 'Mejor contraste',
        body: 'Algunos textos podrían tener más contraste sobre el fondo.',
        createdAt: '2026-12-18T10:20:30.123Z',
      },
    ]);
  });
});
