import { ApiError, defineApiHandler } from '../../utils/api';
import { searchPlants } from '../../utils/plants';

export default defineApiHandler(
  async (event) => {
    const url = new URL(event.req.url);
    const values = url.searchParams.getAll('q');
    if (values.length !== 1) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Indica una única búsqueda de planta.');
    }
    return searchPlants(values[0] ?? '');
  },
  {
    headers: { 'cache-control': 'public, max-age=300' },
    rateLimit: {
      namespace: 'plant-search',
      limit: 30,
      windowSeconds: 60,
      identity: 'ip',
    },
  },
);
