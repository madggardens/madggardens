import { defineApiHandler } from '../../utils/api';
import { listPublicGardens, parseGardenListQuery } from '../../utils/gardens';
import { getAuthenticatedUser } from '../../utils/auth';

export default defineApiHandler(
  async (event) => {
    await getAuthenticatedUser(event);
    return listPublicGardens(parseGardenListQuery(new URL(event.req.url)));
  },
  {
    headers: {
      'cache-control': 'private, no-store',
    },
    rateLimit: {
      namespace: 'member-gardens',
      limit: 120,
      windowSeconds: 60,
      identity: 'authorization',
    },
  },
);
