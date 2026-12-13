import { getRouterParam } from 'h3';

import {
  createGardenSuggestionRequestSchema,
  gardenIdParamsSchema,
} from '../../../../shared/contracts/gardens';
import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser } from '../../../utils/auth';
import { createGardenSuggestion } from '../../../utils/garden-suggestions';
import { parseJsonBody } from '../../../utils/request';

export default defineApiHandler(
  async (event) => {
    const user = await getAuthenticatedUser(event);
    const id = gardenIdParamsSchema.safeParse({ id: getRouterParam(event, 'id') });
    if (!id.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'El identificador del jardín no es válido.');
    }
    const input = await parseJsonBody(event, createGardenSuggestionRequestSchema);
    return createGardenSuggestion(user, id.data.id, input);
  },
  {
    status: 201,
    headers: { 'cache-control': 'private, no-store' },
    rateLimit: {
      namespace: 'garden-suggestion',
      limit: 20,
      windowSeconds: 3600,
      identity: 'authorization',
    },
  },
);
