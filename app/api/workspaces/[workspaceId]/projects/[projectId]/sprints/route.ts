import { apiHandler, created, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { createSprintSchema } from '@/lib/validation/boardSprint';
import { createSprint, listProjectSprints } from '@/services/sprintService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await listProjectSprints(projectCtx));
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'sprints:manage');
    const body = createSprintSchema.parse(await req.json());
    return created(await createSprint(projectCtx, body));
  },
);
