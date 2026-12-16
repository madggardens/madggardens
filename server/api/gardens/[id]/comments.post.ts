import { getRouterParam } from 'h3';

import { createGardenCommentRequestSchema } from '../../../../shared/contracts/comments';
import { gardenIdParamsSchema } from '../../../../shared/contracts/gardens';
import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser } from '../../../utils/auth';
import { createGardenComment } from '../../../utils/comments';
import { parseJsonBody } from '../../../utils/request';

export default defineApiHandler(
  async (event) => {
    const id = gardenIdParamsSchema.safeParse({ id: getRouterParam(event, 'id') });
    if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Jardín no válido.');
    const user = await getAuthenticatedUser(event);
    const input = await parseJsonBody(event, createGardenCommentRequestSchema);
    return {
      data: await createGardenComment(id.data.id, user, input.body, input.parentCommentId),
    };
  },
  {
    status: 201,
    rateLimit: { namespace: 'comments', limit: 8, windowSeconds: 60, identity: 'authorization' },
  },
);
