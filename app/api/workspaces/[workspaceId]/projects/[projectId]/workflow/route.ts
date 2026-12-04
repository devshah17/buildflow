import { apiHandler, created, ok } from '@/lib/api/response';
import { resolveProjectRouteContext } from '@/lib/auth/projectRoute';
import { addWorkflowStageSchema, updateWorkflowSchema } from '@/lib/validation/workflow';
import {
  addWorkflowStage,
  getProjectWorkflowDetails,
  updateProjectWorkflow,
} from '@/services/workflowService';

export const GET = apiHandler<{ workspaceId: string; projectId: string }>(
  async (_req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'issues:read');
    return ok(await getProjectWorkflowDetails(projectCtx));
  },
);

export const POST = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'workflows:manage');
    const body = addWorkflowStageSchema.parse(await req.json());
    return created(await addWorkflowStage(projectCtx, body));
  },
);

export const PATCH = apiHandler<{ workspaceId: string; projectId: string }>(
  async (req, context) => {
    const projectCtx = await resolveProjectRouteContext(context.params, 'workflows:manage');
    const body = updateWorkflowSchema.parse(await req.json());
    return ok(await updateProjectWorkflow(projectCtx, body));
  },
);
