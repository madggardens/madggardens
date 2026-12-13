import { getRouterParam } from 'h3';

import {
  adminUpdateGardenRequestSchema,
  gardenIdParamsSchema,
} from '../../../../shared/contracts/gardens';
import { updateAdminGarden } from '../../../utils/admin-moderation';
import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser, requireAdmin } from '../../../utils/auth';
import { getVisibleGarden } from '../../../utils/gardens';
import { parseJsonBody } from '../../../utils/request';

export default defineApiHandler(
  async (event, requestId) => {
    const admin = requireAdmin(await getAuthenticatedUser(event));
    const id = gardenIdParamsSchema.safeParse({ id: getRouterParam(event, 'id') });
    if (!id.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'El identificador del jardín no es válido.');
    }
    const input = await parseJsonBody(event, adminUpdateGardenRequestSchema);
    await updateAdminGarden(admin, requestId, id.data.id, input);
    return { data: await getVisibleGarden(id.data.id, admin) };
  },
  { headers: { 'cache-control': 'private, no-store' } },
);
