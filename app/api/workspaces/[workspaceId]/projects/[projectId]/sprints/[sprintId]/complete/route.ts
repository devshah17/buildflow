import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { completeSprintSchema } from '@/lib/validation/boardSprint';
import { completeSprint } from '@/services/sprintService';

export const POST = apiHandler<{ workspaceId: string; projectId: string; sprintId: string }>(
  async (req, context) => {
    const { sprintId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'sprints:manage');
    const raw = await req.json().catch(() => ({}));
    const body = completeSprintSchema.parse(raw);
    return ok(await completeSprint(projectCtx, sprintId, body));
  },
);
