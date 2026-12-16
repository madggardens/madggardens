import type { CurrentUserResponse } from '../../../shared/contracts/auth';
import { defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';
import { getUserNickname } from '../../utils/comments';

export default defineApiHandler(async (event): Promise<CurrentUserResponse> => {
  const user = await getAuthenticatedUser(event);
  return {
    data: { ...user, nickname: await getUserNickname(user.id) },
  };
});
