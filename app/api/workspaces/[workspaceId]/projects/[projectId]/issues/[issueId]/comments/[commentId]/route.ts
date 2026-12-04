import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { updateCommentSchema } from '@/lib/validation/issue';
import { deleteComment, updateComment } from '@/services/issueCollabService';

export const PATCH = apiHandler<{
  workspaceId: string;
  projectId: string;
  issueId: string;
  commentId: string;
}>(async (req, context) => {
  const { issueId, commentId } = await context.params;
  const projectCtx = await resolveProjectRouteContext(context.params, 'comments:create');
  const body = updateCommentSchema.parse(await req.json());
  return ok(await updateComment(projectCtx, issueId, commentId, body));
});

export const DELETE = apiHandler<{
  workspaceId: string;
  projectId: string;
  issueId: string;
  commentId: string;
}>(async (_req, context) => {
  const { issueId, commentId } = await context.params;
  const projectCtx = await resolveProjectRouteContext(context.params, 'comments:create');
  return ok(await deleteComment(projectCtx, issueId, commentId));
});
