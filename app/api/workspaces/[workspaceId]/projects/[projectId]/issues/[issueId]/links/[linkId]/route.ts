import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { deleteIssueLink } from '@/services/issueCollabService';

export const DELETE = apiHandler<{
  workspaceId: string;
  projectId: string;
  issueId: string;
  linkId: string;
}>(async (_req, context) => {
  const { issueId, linkId } = await context.params;
  const projectCtx = await resolveProjectRouteContext(context.params, 'issues:edit');
  return ok(await deleteIssueLink(projectCtx, issueId, linkId));
});
