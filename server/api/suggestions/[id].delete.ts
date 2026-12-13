import { getRouterParam } from 'h3';

import { gardenIdParamsSchema } from '../../../shared/contracts/gardens';
import { ApiError, defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';
import { cancelGardenSuggestion } from '../../utils/garden-suggestions';

export default defineApiHandler(
  async (event) => {
    const user = await getAuthenticatedUser(event);
    const id = gardenIdParamsSchema.safeParse({ id: getRouterParam(event, 'id') });
    if (!id.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'El identificador no es válido.');
    }
    await cancelGardenSuggestion(id.data.id, user);
    return undefined;
  },
  { status: 204, headers: { 'cache-control': 'private, no-store' } },
);
