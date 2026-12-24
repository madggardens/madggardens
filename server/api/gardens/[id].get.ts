import { getRouterParam } from 'h3';

import {
  gardenReferenceSchema,
  type GardenDetailResponse,
} from '../../../shared/contracts/gardens';
import { defineApiHandler, ApiError } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';
import { getVisibleGarden } from '../../utils/gardens';

export default defineApiHandler(
  async (event): Promise<GardenDetailResponse> => {
    const id = gardenReferenceSchema.safeParse(getRouterParam(event, 'id'));
    if (!id.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'El identificador del jardín no es válido.');
    }

    const viewer = await getAuthenticatedUser(event);
    return { data: await getVisibleGarden(id.data, viewer) };
  },
  {
    headers: { 'cache-control': 'private, no-store' },
  },
);
