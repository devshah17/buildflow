import { Types, type ClientSession } from 'mongoose';
import { NotFoundError, ValidationError } from '@/lib/api/errors';
import type { ProjectAccessContext } from '@/lib/auth/rbac';
import { IssueModel, type IIssue } from '@/models/Issue';
import { IssueActivityModel } from '@/models/IssueActivity';
import { OrganizationMemberModel } from '@/models/OrganizationMember';
import type { IProject } from '@/models/Project';
import { UserModel } from '@/models/User';
import { WorkflowModel, type IWorkflow, type WorkflowStatusDef } from '@/models/Workflow';
import { WorkspaceMemberModel } from '@/models/WorkspaceMember';

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

/**
 * Resolves an issue within the active project by Mongo ObjectId or case-insensitive key.
 */
export async function resolveProjectIssue(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
): Promise<IIssue> {
  const query = Types.ObjectId.isValid(issueIdOrKey)
    ? { _id: new Types.ObjectId(issueIdOrKey), projectId: ctx.project._id, workspaceId: ctx.workspace._id }
    : { key: issueIdOrKey.toUpperCase().trim(), projectId: ctx.project._id, workspaceId: ctx.workspace._id };

  const issue = await IssueModel.findOne(query);
  if (!issue) {
    throw new NotFoundError('Issue not found in this project');
  }
  return issue;
}

/**
 * Loads the project's default workflow (or throws if missing).
 */
export async function getProjectWorkflow(project: IProject): Promise<IWorkflow> {
  const workflow = project.defaultWorkflowId
    ? await WorkflowModel.findById(project.defaultWorkflowId)
    : await WorkflowModel.findOne({ projectId: project._id, isDefault: true });

  if (!workflow || workflow.statuses.length === 0) {
    throw new NotFoundError('Default project workflow not found');
  }
  return workflow;
}

/**
 * Resolves a workflow status by ID, falling back to the initial status when omitted.
 */
export function resolveWorkflowStatus(
  workflow: IWorkflow,
  statusId?: string,
): WorkflowStatusDef {
  if (!statusId) {
    const sorted = [...workflow.statuses].sort((a, b) => a.order - b.order);
    return sorted[0]!;
  }
  const matched = workflow.statuses.find((s) => s.id === statusId);
  if (!matched) {
    throw new ValidationError(`Status "${statusId}" does not exist in this project workflow`);
  }
  return matched;
}

/**
 * Verifies that every referenced user ID has access to the workspace (via workspace membership or org admin role).
 */
export async function assertWorkspaceUsers(
  organizationId: Types.ObjectId,
  workspaceId: Types.ObjectId,
  userIds: string[],
): Promise<Types.ObjectId[]> {
  if (userIds.length === 0) return [];
  const uniqueIds = Array.from(new Set(userIds)).map((id) => new Types.ObjectId(id));

  const [wsMembers, orgAdmins] = await Promise.all([
    WorkspaceMemberModel.find({ workspaceId, userId: { $in: uniqueIds } })
      .select('userId')
      .lean(),
    OrganizationMemberModel.find({
      organizationId,
      userId: { $in: uniqueIds },
      roleKey: { $in: ['super_admin', 'organization_admin'] },
    })
      .select('userId')
      .lean(),
  ]);

  const validSet = new Set([
    ...wsMembers.map((m) => m.userId.toString()),
    ...orgAdmins.map((m) => m.userId.toString()),
  ]);

  for (const oid of uniqueIds) {
    if (!validSet.has(oid.toString())) {
      throw new ValidationError('Referenced user is not a member of this workspace');
    }
  }
  return uniqueIds;
}

/**
 * Fetches lightweight user profiles keyed by string ID for serialization.
 */
export async function loadUserSummaryMap(
  userIds: Array<Types.ObjectId | string | null | undefined>,
): Promise<Map<string, UserSummary>> {
  const uniqueIds = Array.from(
    new Set(
      userIds
        .filter((v): v is Types.ObjectId | string => Boolean(v))
        .map((v) => v.toString()),
    ),
  );
  const map = new Map<string, UserSummary>();
  if (uniqueIds.length === 0) return map;

  const users = await UserModel.find({ _id: { $in: uniqueIds } })
    .select('name email avatarUrl')
    .lean();

  for (const user of users) {
    map.set(user._id.toString(), {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
    });
  }
  return map;
}

/**
 * Records an immutable field-level or lifecycle activity entry for an issue.
 */
export async function recordIssueActivity(input: {
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  issueId: Types.ObjectId;
  actorId: Types.ObjectId;
  action: string;
  field?: string;
  fromValue?: unknown;
  toValue?: unknown;
  session?: ClientSession;
}): Promise<void> {
  await IssueActivityModel.create(
    [
      {
        organizationId: input.organizationId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        issueId: input.issueId,
        actorId: input.actorId,
        action: input.action,
        field: input.field,
        fromValue: input.fromValue,
        toValue: input.toValue,
      },
    ],
    input.session ? { session: input.session } : undefined,
  );
}
