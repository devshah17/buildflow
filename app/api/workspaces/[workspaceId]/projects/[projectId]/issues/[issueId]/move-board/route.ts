import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { moveBoardIssueSchema } from '@/lib/validation/boardSprint';
import { moveOrReorderIssueOnBoard } from '@/services/boardService';

export const POST = apiHandler<{ workspaceId: string; projectId: string; issueId: string }>(
  async (req, context) => {
    const { issueId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    const body = moveBoardIssueSchema.parse(await req.json());
    return ok(await moveOrReorderIssueOnBoard(projectCtx, issueId, body));
  },
);
