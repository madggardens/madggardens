import { getRouterParam } from 'h3';

import {
  gardenIdParamsSchema,
  moderateGardenSuggestionRequestSchema,
} from '../../../../shared/contracts/gardens';
import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser } from '../../../utils/auth';
import { getGardenSuggestion, moderateGardenSuggestion } from '../../../utils/garden-suggestions';
import { parseJsonBody } from '../../../utils/request';

export default defineApiHandler(
  async (event, requestId) => {
    const user = await getAuthenticatedUser(event);
    const id = gardenIdParamsSchema.safeParse({ id: getRouterParam(event, 'id') });
    if (!id.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'El identificador no es válido.');
    }
    const input = await parseJsonBody(event, moderateGardenSuggestionRequestSchema);
    await moderateGardenSuggestion(id.data.id, user, requestId, input);
    return { data: await getGardenSuggestion(id.data.id, user) };
  },
  {
    headers: { 'cache-control': 'private, no-store' },
    rateLimit: {
      namespace: 'suggestion-moderation',
      limit: 60,
      windowSeconds: 3600,
      identity: 'authorization',
    },
  },
);
