import { getRouterParam } from 'h3';

import { gardenIdParamsSchema } from '../../../../shared/contracts/gardens';
import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser } from '../../../utils/auth';
import { listGardenComments } from '../../../utils/comments';

export default defineApiHandler(async (event) => {
  const id = gardenIdParamsSchema.safeParse({ id: getRouterParam(event, 'id') });
  if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Jardín no válido.');
  const user = await getAuthenticatedUser(event);
  return { data: await listGardenComments(id.data.id, user) };
});
