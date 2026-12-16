import { updateProfileRequestSchema } from '../../../shared/contracts/comments';
import { defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';
import { setUserNickname } from '../../utils/comments';
import { parseJsonBody } from '../../utils/request';

export default defineApiHandler(async (event) => {
  const user = await getAuthenticatedUser(event);
  const input = await parseJsonBody(event, updateProfileRequestSchema);
  return { data: { nickname: await setUserNickname(user.id, input.nickname) } };
});
