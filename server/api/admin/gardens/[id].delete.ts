import { getRouterParam } from 'h3';

import { gardenIdParamsSchema } from '../../../../shared/contracts/gardens';
import { deleteAdminGarden } from '../../../utils/admin-moderation';
import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser, requireAdmin } from '../../../utils/auth';

export default defineApiHandler(
  async (event, requestId) => {
    const admin = requireAdmin(await getAuthenticatedUser(event));
    const id = gardenIdParamsSchema.safeParse({ id: getRouterParam(event, 'id') });
    if (!id.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'El identificador del jardín no es válido.');
    }
    await deleteAdminGarden(admin, requestId, id.data.id);
    return undefined;
  },
  { status: 204, headers: { 'cache-control': 'private, no-store' } },
);
