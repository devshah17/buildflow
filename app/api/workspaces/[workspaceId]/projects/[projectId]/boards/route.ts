import { apiHandler, created, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { createBoardSchema } from '@/lib/validation/boardSprint';
import {
  createBoard,
  getBoardWorkspaceView,
  listProjectBoards,
} from '@/services/boardService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    const boardId = req.nextUrl.searchParams.get('boardId') ?? undefined;
    const sprintId = req.nextUrl.searchParams.get('sprintId') ?? undefined;
    if (req.nextUrl.searchParams.get('mode') === 'list') {
      return ok(await listProjectBoards(projectCtx));
    }
    return ok(await getBoardWorkspaceView(projectCtx, boardId, sprintId));
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'boards:manage');
    const body = createBoardSchema.parse(await req.json());
    return created(await createBoard(projectCtx, body));
  },
);
