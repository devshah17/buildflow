import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { toggleReactionSchema } from '@/lib/validation/issue';
import { toggleCommentReaction } from '@/services/issueCollabService';

export const POST = apiHandler<{
  workspaceId: string;
  projectId: string;
  issueId: string;
  commentId: string;
}>(async (req, context) => {
  const { issueId, commentId } = await context.params;
  const projectCtx = await resolveProjectRouteContext(context.params, 'comments:create');
  const body = toggleReactionSchema.parse(await req.json());
  return ok(await toggleCommentReaction(projectCtx, issueId, commentId, body.emoji));
});
