import { getRouterParam } from 'h3';
import { z } from 'zod';

import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser } from '../../../utils/auth';
import { reportGardenComment } from '../../../utils/comments';

export default defineApiHandler(
  async (event) => {
    const id = z.uuid().safeParse(getRouterParam(event, 'id'));
    if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Comentario no válido.');
    const user = await getAuthenticatedUser(event);
    return { data: { reported: await reportGardenComment(id.data, user) } };
  },
  {
    status: 201,
    rateLimit: {
      namespace: 'comment-reports',
      limit: 10,
      windowSeconds: 300,
      identity: 'authorization',
    },
  },
);
