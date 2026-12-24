import { achievementActionSchema } from '../../../shared/contracts/achievements';
import { applyAchievementAction } from '../../utils/achievements';
import { defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';
import { parseJsonBody } from '../../utils/request';

export default defineApiHandler(
  async (event) => {
    const user = await getAuthenticatedUser(event);
    const input = await parseJsonBody(event, achievementActionSchema);
    return { data: await applyAchievementAction(user.id, input) };
  },
  { headers: { 'cache-control': 'private, no-store' } },
);
