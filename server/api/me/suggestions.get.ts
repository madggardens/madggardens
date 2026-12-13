import { defineApiHandler } from '../../utils/api';
import { getAuthenticatedUser } from '../../utils/auth';
import { listUserSuggestions } from '../../utils/garden-suggestions';

export default defineApiHandler(
  async (event) => listUserSuggestions(await getAuthenticatedUser(event)),
  { headers: { 'cache-control': 'private, no-store' } },
);
