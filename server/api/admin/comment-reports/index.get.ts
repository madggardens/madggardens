import { defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser, requireAdmin } from '../../../utils/auth';
import { listReportedComments } from '../../../utils/comments';

export default defineApiHandler(async (event) => {
  requireAdmin(await getAuthenticatedUser(event));
  return { data: await listReportedComments() };
});
