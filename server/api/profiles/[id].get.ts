import { getRouterParam } from 'h3';
import { z } from 'zod';
import { getCommunityAchievementProfile } from '../../utils/achievements';
import { ApiError, defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';

export default defineApiHandler(
  async (event) => {
    await getAuthenticatedUser(event);
    const id = z.uuid().safeParse(getRouterParam(event, 'id'));
    if (!id.success) throw new ApiError(404, 'NOT_FOUND', 'No se ha encontrado el perfil.');
    return getCommunityAchievementProfile(id.data);
  },
  { headers: { 'cache-control': 'private, no-store' } },
);
