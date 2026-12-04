import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { updateSprintSchema } from '@/lib/validation/boardSprint';
import { deleteSprint, updateSprint } from '@/services/sprintService';

export const PATCH = apiHandler<{ workspaceId: string; projectId: string; sprintId: string }>(
  async (req, context) => {
    const { sprintId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'sprints:manage');
    const body = updateSprintSchema.parse(await req.json());
    return ok(await updateSprint(projectCtx, sprintId, body));
  },
);

export const DELETE = apiHandler<{ workspaceId: string; projectId: string; sprintId: string }>(
  async (_req, context) => {
    const { sprintId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'sprints:manage');
    return ok(await deleteSprint(projectCtx, sprintId));
  },
);
