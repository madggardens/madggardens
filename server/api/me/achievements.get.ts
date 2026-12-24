import { getAchievements } from '../../utils/achievements';
import { defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';

export default defineApiHandler(
  async (event) => {
    const user = await getAuthenticatedUser(event);
    return { data: await getAchievements(user.id) };
  },
  { headers: { 'cache-control': 'private, no-store' } },
);
