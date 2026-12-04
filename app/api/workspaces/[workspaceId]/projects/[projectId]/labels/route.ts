import { apiHandler, created, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { createLabelSchema } from '@/lib/validation/issue';
import { createLabel, listProjectLabels } from '@/services/issueCollabService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await listProjectLabels(projectCtx));
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:edit');
    const body = createLabelSchema.parse(await req.json());
    return created(await createLabel(projectCtx, body));
  },
);
