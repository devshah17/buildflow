import { apiHandler, created, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { createComponentSchema } from '@/lib/validation/issue';
import { createComponent, listProjectComponents } from '@/services/issueCollabService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await listProjectComponents(projectCtx));
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'projects:manage');
    const body = createComponentSchema.parse(await req.json());
    return created(await createComponent(projectCtx, body));
  },
);
