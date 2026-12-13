import { defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';
import { listReviewableSuggestions } from '../../utils/garden-suggestions';

export default defineApiHandler(
  async (event) => listReviewableSuggestions(await getAuthenticatedUser(event)),
  { headers: { 'cache-control': 'private, no-store' } },
);
