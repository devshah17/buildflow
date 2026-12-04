import { apiHandler, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { startSprintSchema } from '@/lib/validation/boardSprint';
import { startSprint } from '@/services/sprintService';

export const POST = apiHandler<{ workspaceId: string; projectId: string; sprintId: string }>(
  async (req, context) => {
    const { sprintId } = await context.params;
    const projectCtx = await resolveProjectRouteContext(context.params, 'sprints:manage');
    const body = startSprintSchema.parse(await req.json());
    return ok(await startSprint(projectCtx, sprintId, body));
  },
);
