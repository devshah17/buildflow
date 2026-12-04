import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { updateBoardSchema } from '@/lib/validation/boardSprint';
import { deleteBoard, getBoardWorkspaceView, updateBoard } from '@/services/boardService';

export const GET = apiHandler<{ workspaceId: string; projectId: string; boardId: string }>(
  async (req, context) => {
    const { boardId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    const sprintId = req.nextUrl.searchParams.get('sprintId') ?? undefined;
    return ok(await getBoardWorkspaceView(projectCtx, boardId, sprintId));
  },
);

export const PATCH = apiHandler<{ workspaceId: string; projectId: string; boardId: string }>(
  async (req, context) => {
    const { boardId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'boards:manage');
    const body = updateBoardSchema.parse(await req.json());
    return ok(await updateBoard(projectCtx, boardId, body));
  },
);

export const DELETE = apiHandler<{ workspaceId: string; projectId: string; boardId: string }>(
  async (_req, context) => {
    const { boardId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'boards:manage');
    return ok(await deleteBoard(projectCtx, boardId));
  },
);
