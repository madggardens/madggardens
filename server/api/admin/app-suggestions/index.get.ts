import { defineApiHandler } from '../../../utils/api';
import { listAppSuggestions } from '../../../utils/app-suggestions';
import { getAuthenticatedUser, requireAdmin } from '../../../utils/auth';

export default defineApiHandler(async (event) => {
  requireAdmin(await getAuthenticatedUser(event));
  return { data: await listAppSuggestions() };
});
