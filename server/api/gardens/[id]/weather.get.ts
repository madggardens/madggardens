import { getRouterParam } from 'h3';

import { gardenIdParamsSchema } from '../../../../shared/contracts/gardens';
import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser } from '../../../utils/auth';
import { getVisibleGarden } from '../../../utils/gardens';
import { getWeatherForecast } from '../../../utils/weather';

export default defineApiHandler(
  async (event) => {
    const user = await getAuthenticatedUser(event);
    const id = gardenIdParamsSchema.safeParse({ id: getRouterParam(event, 'id') });
    if (!id.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'El identificador del jardín no es válido.');
    }
    const garden = await getVisibleGarden(id.data.id, user);
    const [longitude, latitude] = garden.location.coordinates;
    return getWeatherForecast(longitude, latitude);
  },
  {
    headers: { 'cache-control': 'private, max-age=900' },
    rateLimit: {
      namespace: 'garden-weather',
      limit: 60,
      windowSeconds: 3600,
      identity: 'authorization',
    },
  },
);
