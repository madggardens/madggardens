import { getRouterParam } from 'h3';
import { z } from 'zod';

import { moderateCommentReportRequestSchema } from '../../../../shared/contracts/comments';
import { ApiError, defineApiHandler } from '../../../utils/api';
import { getAuthenticatedUser, requireAdmin } from '../../../utils/auth';
import { moderateCommentReports } from '../../../utils/comments';
import { parseJsonBody } from '../../../utils/request';

export default defineApiHandler(async (event) => {
  const id = z.uuid().safeParse(getRouterParam(event, 'id'));
  if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Comentario no válido.');
  const admin = requireAdmin(await getAuthenticatedUser(event));
  const input = await parseJsonBody(event, moderateCommentReportRequestSchema);
  await moderateCommentReports(id.data, admin, input);
  return { data: { resolved: true as const } };
});
