import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('./supabase', () => ({
  getServerSupabaseClient: () => ({ rpc: mocks.rpc }),
}));

import { createGardenComment, listGardenComments, listReportedComments } from './comments';

const user = {
  id: '95000000-0000-4000-8000-000000000002',
  email: 'comments@example.test',
  role: 'user' as const,
};

describe('comment timestamps', () => {
  beforeEach(() => mocks.rpc.mockReset());

  it('normalizes PostgreSQL timezone offsets before returning a comment', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [
        {
          id: '95000000-0000-4000-8000-000000000020',
          garden_id: '95000000-0000-4000-8000-000000000010',
          parent_comment_id: null,
          author_id: '95000000-0000-4000-8000-000000000002',
          nickname: 'Vecina Verde',
          body: 'Comentario de prueba',
          created_at: '2026-12-16T01:25:59.840465+00:00',
          is_own: true,
          reported_by_viewer: false,
        },
      ],
      error: null,
    });
    mocks.rpc.mockResolvedValueOnce({ data: [], error: null });

    const result = await listGardenComments('95000000-0000-4000-8000-000000000010', user);

    expect(result[0]?.createdAt).toBe('2026-12-16T01:25:59.840Z');
    expect(result[0]?.parentCommentId).toBeNull();
  });

  it('passes the root comment id when creating a reply', async () => {
    mocks.rpc
      .mockResolvedValueOnce({
        data: '95000000-0000-4000-8000-000000000021',
        error: null,
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: '95000000-0000-4000-8000-000000000021',
            garden_id: '95000000-0000-4000-8000-000000000010',
            parent_comment_id: '95000000-0000-4000-8000-000000000020',
            author_id: user.id,
            nickname: 'Vecina Verde',
            body: 'Respuesta de prueba',
            created_at: '2026-12-16T01:26:00+00:00',
            is_own: true,
            reported_by_viewer: false,
          },
        ],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [{ user_id: user.id, achievement_id: 'comments-1' }],
        error: null,
      });

    const result = await createGardenComment(
      '95000000-0000-4000-8000-000000000010',
      user,
      'Respuesta de prueba',
      '95000000-0000-4000-8000-000000000020',
    );

    expect(mocks.rpc).toHaveBeenNthCalledWith(1, 'create_garden_comment', {
      p_garden_id: '95000000-0000-4000-8000-000000000010',
      p_author_id: user.id,
      p_body: 'Respuesta de prueba',
      p_parent_comment_id: '95000000-0000-4000-8000-000000000020',
    });
    expect(result.parentCommentId).toBe('95000000-0000-4000-8000-000000000020');
    expect(result.featuredAchievement?.name).toBe('Romper el hielo');
  });

  it('returns a validation error when attempting a second reply level', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'NESTED_REPLY_NOT_ALLOWED' },
    });

    await expect(
      createGardenComment(
        '95000000-0000-4000-8000-000000000010',
        user,
        'Respuesta anidada',
        '95000000-0000-4000-8000-000000000021',
      ),
    ).rejects.toMatchObject({
      status: 409,
      message: 'Solo se permite un nivel de respuestas.',
    });
  });

  it('normalizes both dates in the administrator report queue', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [
        {
          comment_id: '95000000-0000-4000-8000-000000000020',
          garden_id: '95000000-0000-4000-8000-000000000010',
          garden_name: 'Jardín comentado',
          author_nickname: 'Vecina Verde',
          body: 'Comentario de prueba',
          comment_created_at: '2026-12-16T01:25:59.840465+00:00',
          report_count: 1,
          first_reported_at: '2026-12-16T01:30:01.100001+00:00',
        },
      ],
      error: null,
    });

    const result = await listReportedComments();

    expect(result[0]?.commentCreatedAt).toBe('2026-12-16T01:25:59.840Z');
    expect(result[0]?.firstReportedAt).toBe('2026-12-16T01:30:01.100Z');
  });
});
