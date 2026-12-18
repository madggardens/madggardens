import type { CreateAppSuggestionResponse } from '../../../shared/contracts/app-suggestions';
import { createAppSuggestionRequestSchema } from '../../../shared/contracts/app-suggestions';
import { defineApiHandler } from '../../utils/api';
import { createAppSuggestion } from '../../utils/app-suggestions';
import { getAuthenticatedUser } from '../../utils/auth';
import { parseJsonBody } from '../../utils/request';

export default defineApiHandler(
  async (event): Promise<CreateAppSuggestionResponse> => {
    const user = await getAuthenticatedUser(event);
    const input = await parseJsonBody(event, createAppSuggestionRequestSchema);
    return { data: { id: await createAppSuggestion(user, input) } };
  },
  {
    status: 201,
    headers: { 'cache-control': 'private, no-store' },
    rateLimit: {
      namespace: 'app-suggestions',
      limit: 10,
      windowSeconds: 3600,
      identity: 'authorization',
    },
  },
);
