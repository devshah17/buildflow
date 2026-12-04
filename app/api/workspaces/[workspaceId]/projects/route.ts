import { apiHandler, created, ok } from '@/lib/api/response';
import { requireAuthUser, requireWorkspaceAccess } from '@/lib/auth/rbac';
import { parseSearchParams } from '@/lib/validation/common';
import { createProjectSchema, listProjectsQuerySchema } from '@/lib/validation/project';
import { createProject, listWorkspaceProjects } from '@/services/projectService';

export const GET = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:read');
  const query = parseSearchParams(req.nextUrl.searchParams, listProjectsQuerySchema);
  const result = await listWorkspaceProjects(wsCtx, query);
  return ok(result.items, result.meta);
});

export const POST = apiHandler<{ workspaceId: string }>(async (req, context) => {
  const { workspaceId } = await context.params;
  const userCtx = await requireAuthUser();
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceId, 'projects:create');
  const body = createProjectSchema.parse(await req.json());
  return created(await createProject(wsCtx, body));
});
