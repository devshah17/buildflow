import { Types, type QueryFilter } from 'mongoose';
import { ConflictError, ForbiddenError, NotFoundError } from '@/lib/api/errors';
import {
  assertCanAssignRole,
  getRoleRankAndPermissions,
  type ProjectAccessContext,
  type WorkspaceAccessContext,
} from '@/lib/auth/rbac';
import { DEFAULT_ROLE_DEFINITIONS, isDefaultRoleKey, type Permission } from '@/lib/config/permissions';
import { withTransaction } from '@/lib/db/mongoose';
import { executePaginatedQuery } from '@/lib/db/pagination';
import type { PaginationQuery } from '@/lib/validation/common';
import { AuditLogModel } from '@/models/AuditLog';
import { BoardModel } from '@/models/Board';
import { ComponentModel } from '@/models/Component';
import { IssueModel } from '@/models/Issue';
import { IssueActivityModel } from '@/models/IssueActivity';
import { IssueCommentModel } from '@/models/IssueComment';
import { IssueLinkModel } from '@/models/IssueLink';
import { LabelModel } from '@/models/Label';
import { ProjectModel, type IProject, type ProjectStatus } from '@/models/Project';
import { ProjectMemberModel } from '@/models/ProjectMember';
import { SprintModel } from '@/models/Sprint';
import { UserModel } from '@/models/User';
import { createDefaultWorkflowStatuses, WorkflowModel } from '@/models/Workflow';
import { WorkspaceMemberModel } from '@/models/WorkspaceMember';
import { recordAuditLog } from '@/services/auditService';

export interface ProjectProgressStats {
  totalIssues: number;
  todoIssues: number;
  inProgressIssues: number;
  doneIssues: number;
  overdueIssues: number;
  completionPercentage: number;
}

async function aggregateProjectStatsMap(
  projectIds: Types.ObjectId[],
): Promise<Map<string, ProjectProgressStats>> {
  const statsMap = new Map<string, ProjectProgressStats>();
  if (projectIds.length === 0) return statsMap;

  const now = new Date();
  const rows = await IssueModel.aggregate<{
    _id: Types.ObjectId;
    totalIssues: number;
    todoIssues: number;
    inProgressIssues: number;
    doneIssues: number;
    overdueIssues: number;
  }>([
    { $match: { projectId: { $in: projectIds } } },
    {
      $group: {
        _id: '$projectId',
        totalIssues: { $sum: 1 },
        todoIssues: { $sum: { $cond: [{ $eq: ['$statusCategory', 'todo'] }, 1, 0] } },
        inProgressIssues: {
          $sum: { $cond: [{ $eq: ['$statusCategory', 'in_progress'] }, 1, 0] },
        },
        doneIssues: { $sum: { $cond: [{ $eq: ['$statusCategory', 'done'] }, 1, 0] } },
        overdueIssues: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$statusCategory', 'done'] },
                  { $ne: ['$dueDate', null] },
                  { $lt: ['$dueDate', now] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  for (const row of rows) {
    const completionPercentage =
      row.totalIssues > 0 ? Math.round((row.doneIssues / row.totalIssues) * 100) : 0;
    statsMap.set(row._id.toString(), {
      totalIssues: row.totalIssues,
      todoIssues: row.todoIssues,
      inProgressIssues: row.inProgressIssues,
      doneIssues: row.doneIssues,
      overdueIssues: row.overdueIssues,
      completionPercentage,
    });
  }

  return statsMap;
}

const EMPTY_STATS: ProjectProgressStats = {
  totalIssues: 0,
  todoIssues: 0,
  inProgressIssues: 0,
  doneIssues: 0,
  overdueIssues: 0,
  completionPercentage: 0,
};

export async function getAccessibleProjectIdsFilter(
  wsCtx: WorkspaceAccessContext,
): Promise<QueryFilter<IProject>> {
  if (wsCtx.rank >= 80) {
    return {};
  }
  const memberships = await ProjectMemberModel.find({
    workspaceId: wsCtx.workspace._id,
    userId: wsCtx.userId,
  })
    .select('projectId')
    .lean();
  const memberProjectIds = memberships.map((m) => m.projectId);
  return {
    $or: [{ visibility: 'workspace' as const }, { _id: { $in: memberProjectIds } }],
  };
}

export async function listWorkspaceProjects(
  wsCtx: WorkspaceAccessContext,
  query: PaginationQuery & { status?: ProjectStatus; includeArchived?: boolean },
) {
  const accessFilter = await getAccessibleProjectIdsFilter(wsCtx);
  const andConditions: QueryFilter<IProject>[] = [];
  if (Object.keys(accessFilter).length > 0) {
    andConditions.push(accessFilter);
  }
  if (query.search) {
    andConditions.push({
      $or: [
        { name: { $regex: query.search, $options: 'i' } },
        { key: { $regex: query.search, $options: 'i' } },
      ],
    });
  }

  const filter: QueryFilter<IProject> = {
    organizationId: wsCtx.organization._id,
    workspaceId: wsCtx.workspace._id,
    ...(query.status
      ? { status: query.status }
      : query.includeArchived
        ? {}
        : { status: { $ne: 'archived' as const }, archivedAt: null }),
    ...(andConditions.length > 0 ? { $and: andConditions } : {}),
  };

  return executePaginatedQuery({
    page: query.page,
    limit: query.limit,
    countTotal: () => ProjectModel.countDocuments(filter),
    fetchItems: async (skip, limit) => {
      const projects = await ProjectModel.find(filter)
        .sort({ updatedAt: query.sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      const projectIds = projects.map((p) => p._id);
      const leadIds = Array.from(new Set(projects.map((p) => p.leadId)));

      const [statsMap, leads, memberCounts] = await Promise.all([
        aggregateProjectStatsMap(projectIds),
        UserModel.find({ _id: { $in: leadIds } })
          .select('name email avatarUrl')
          .lean(),
        ProjectMemberModel.aggregate<{ _id: Types.ObjectId; count: number }>([
          { $match: { projectId: { $in: projectIds } } },
          { $group: { _id: '$projectId', count: { $sum: 1 } } },
        ]),
      ]);

      const leadMap = new Map(leads.map((l) => [l._id.toString(), l]));
      const memberCountMap = new Map(memberCounts.map((c) => [c._id.toString(), c.count]));

      return projects.map((project) => {
        const lead = leadMap.get(project.leadId.toString());
        return {
          id: project._id.toString(),
          name: project.name,
          key: project.key,
          description: project.description,
          status: project.status,
          category: project.category,
          avatar: project.avatar,
          visibility: project.visibility,
          startDate: project.startDate ? project.startDate.toISOString() : null,
          endDate: project.endDate ? project.endDate.toISOString() : null,
          settings: project.settings,
          issueCounter: project.issueCounter,
          memberCount: memberCountMap.get(project._id.toString()) ?? 0,
          progress: statsMap.get(project._id.toString()) ?? EMPTY_STATS,
          lead: lead
            ? {
                id: lead._id.toString(),
                name: lead.name,
                email: lead.email,
                avatarUrl: lead.avatarUrl,
              }
            : null,
          createdAt: project.createdAt.toISOString(),
          updatedAt: project.updatedAt.toISOString(),
        };
      });
    },
  });
}

async function assertWorkspaceMemberUser(workspaceId: Types.ObjectId, userId: Types.ObjectId) {
  const isMember = await WorkspaceMemberModel.exists({ workspaceId, userId });
  if (!isMember) {
    throw new NotFoundError('Selected user is not a member of this workspace');
  }
}

export async function createProject(
  wsCtx: WorkspaceAccessContext,
  input: {
    name: string;
    key: string;
    description?: string;
    leadId?: string;
    startDate?: Date | null;
    endDate?: Date | null;
    status: 'planned' | 'active' | 'on_hold' | 'completed';
    category: string;
    avatarColor: string;
    visibility: 'private' | 'workspace';
    defaultBoardType: 'kanban' | 'scrum';
    defaultIssueType: 'epic' | 'story' | 'task' | 'bug' | 'subtask' | 'improvement' | 'feature_request';
  },
) {
  const key = input.key.toUpperCase().trim();
  if (await ProjectModel.exists({ workspaceId: wsCtx.workspace._id, key })) {
    throw new ConflictError(`Project key "${key}" already exists in this workspace`);
  }

  const leadObjectId = input.leadId ? new Types.ObjectId(input.leadId) : wsCtx.userId;
  if (input.leadId) {
    await assertWorkspaceMemberUser(wsCtx.workspace._id, leadObjectId);
  }

  const created = await withTransaction(async (session) => {
    const [project] = await ProjectModel.create(
      [
        {
          organizationId: wsCtx.organization._id,
          workspaceId: wsCtx.workspace._id,
          name: input.name.trim(),
          key,
          description: input.description?.trim(),
          leadId: leadObjectId,
          startDate: input.startDate ?? null,
          endDate: input.endDate ?? null,
          status: input.status,
          category: input.category,
          avatar: { color: input.avatarColor },
          visibility: input.visibility,
          settings: {
            defaultIssueType: input.defaultIssueType,
            defaultBoardType: input.defaultBoardType,
            allowTimeTracking: true,
          },
        },
      ],
      { session },
    );

    const statuses = createDefaultWorkflowStatuses();
    const [workflow] = await WorkflowModel.create(
      [
        {
          organizationId: wsCtx.organization._id,
          workspaceId: wsCtx.workspace._id,
          projectId: project._id,
          name: `${project.key} Default Workflow`,
          isDefault: true,
          statuses,
        },
      ],
      { session },
    );

    project.defaultWorkflowId = workflow._id;
    await project.save({ session });

    await BoardModel.create(
      [
        {
          organizationId: wsCtx.organization._id,
          workspaceId: wsCtx.workspace._id,
          projectId: project._id,
          name: `${project.name} Board`,
          type: input.defaultBoardType,
          columns: statuses.map((s) => ({
            id: `col-${s.id}`,
            name: s.name,
            statusIds: [s.id],
            wipLimit: null,
            order: s.order,
          })),
        },
      ],
      { session },
    );

    const memberIds = Array.from(new Set([wsCtx.userId.toString(), leadObjectId.toString()]));
    await ProjectMemberModel.insertMany(
      memberIds.map((uid) => ({
        organizationId: wsCtx.organization._id,
        workspaceId: wsCtx.workspace._id,
        projectId: project._id,
        userId: new Types.ObjectId(uid),
        roleKey: 'project_manager',
      })),
      { session },
    );

    await recordAuditLog({
      organizationId: wsCtx.organization._id,
      workspaceId: wsCtx.workspace._id,
      projectId: project._id,
      actorId: wsCtx.userId,
      action: 'project.created',
      entityType: 'project',
      entityId: project._id.toString(),
      newValue: { name: project.name, key: project.key },
      session,
    });

    return project;
  });

  return {
    id: created._id.toString(),
    name: created.name,
    key: created.key,
    status: created.status,
    visibility: created.visibility,
  };
}

export async function getProjectDetails(ctx: ProjectAccessContext) {
  const [statsMap, lead, workflow, boards, memberCount] = await Promise.all([
    aggregateProjectStatsMap([ctx.project._id]),
    UserModel.findById(ctx.project.leadId).select('name email avatarUrl').lean(),
    ctx.project.defaultWorkflowId
      ? WorkflowModel.findById(ctx.project.defaultWorkflowId).lean()
      : WorkflowModel.findOne({ projectId: ctx.project._id, isDefault: true }).lean(),
    BoardModel.find({ projectId: ctx.project._id }).sort({ createdAt: 1 }).lean(),
    ProjectMemberModel.countDocuments({ projectId: ctx.project._id }),
  ]);

  return {
    id: ctx.project._id.toString(),
    name: ctx.project.name,
    key: ctx.project.key,
    description: ctx.project.description,
    status: ctx.project.status,
    category: ctx.project.category,
    avatar: ctx.project.avatar,
    visibility: ctx.project.visibility,
    startDate: ctx.project.startDate ? ctx.project.startDate.toISOString() : null,
    endDate: ctx.project.endDate ? ctx.project.endDate.toISOString() : null,
    issueCounter: ctx.project.issueCounter,
    settings: ctx.project.settings,
    memberCount,
    progress: statsMap.get(ctx.project._id.toString()) ?? EMPTY_STATS,
    permissions: Array.from(ctx.permissions),
    roleKey: ctx.roleKey,
    lead: lead
      ? { id: lead._id.toString(), name: lead.name, email: lead.email, avatarUrl: lead.avatarUrl }
      : null,
    workflow: workflow
      ? {
          id: workflow._id.toString(),
          name: workflow.name,
          statuses: workflow.statuses,
        }
      : null,
    boards: boards.map((b) => ({
      id: b._id.toString(),
      name: b.name,
      type: b.type,
      columns: b.columns,
    })),
    createdAt: ctx.project.createdAt.toISOString(),
    updatedAt: ctx.project.updatedAt.toISOString(),
  };
}

export async function updateProject(
  ctx: ProjectAccessContext,
  input: {
    name?: string;
    description?: string;
    leadId?: string;
    startDate?: Date | null;
    endDate?: Date | null;
    status?: ProjectStatus;
    category?: string;
    avatarColor?: string;
    visibility?: 'private' | 'workspace';
    settings?: {
      defaultIssueType?: 'epic' | 'story' | 'task' | 'bug' | 'subtask' | 'improvement' | 'feature_request';
      defaultBoardType?: 'kanban' | 'scrum';
      allowTimeTracking?: boolean;
    };
  },
) {
  const previous = {
    name: ctx.project.name,
    status: ctx.project.status,
    visibility: ctx.project.visibility,
  };

  if (input.leadId) {
    const nextLeadId = new Types.ObjectId(input.leadId);
    await assertWorkspaceMemberUser(ctx.workspace._id, nextLeadId);
    ctx.project.leadId = nextLeadId;
  }
  if (input.name !== undefined) ctx.project.name = input.name.trim();
  if (input.description !== undefined) ctx.project.description = input.description.trim();
  if (input.startDate !== undefined) ctx.project.startDate = input.startDate;
  if (input.endDate !== undefined) ctx.project.endDate = input.endDate;
  if (input.status !== undefined) {
    ctx.project.status = input.status;
    ctx.project.archivedAt = input.status === 'archived' ? new Date() : null;
  }
  if (input.category !== undefined) ctx.project.category = input.category;
  if (input.avatarColor !== undefined) ctx.project.avatar.color = input.avatarColor;
  if (input.visibility !== undefined) ctx.project.visibility = input.visibility;
  if (input.settings) {
    ctx.project.settings = {
      ...ctx.project.settings,
      ...input.settings,
    };
  }

  await ctx.project.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'project.updated',
    entityType: 'project',
    entityId: ctx.project._id.toString(),
    previousValue: previous,
    newValue: {
      name: ctx.project.name,
      status: ctx.project.status,
      visibility: ctx.project.visibility,
    },
  });

  return getProjectDetails(ctx);
}

export async function archiveProject(ctx: ProjectAccessContext) {
  ctx.project.status = 'archived';
  ctx.project.archivedAt = new Date();
  await ctx.project.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'project.archived',
    entityType: 'project',
    entityId: ctx.project._id.toString(),
  });

  return { archived: true };
}

export async function deleteProject(ctx: ProjectAccessContext) {
  const projectIssues = await IssueModel.find({ projectId: ctx.project._id })
    .select('_id')
    .lean();
  const projectIssueIds = projectIssues.map((i) => i._id);

  await withTransaction(async (session) => {
    await Promise.all([
      IssueCommentModel.deleteMany({ projectId: ctx.project._id }, { session }),
      IssueActivityModel.deleteMany({ projectId: ctx.project._id }, { session }),
      projectIssueIds.length > 0
        ? IssueLinkModel.deleteMany(
            {
              $or: [
                { sourceIssueId: { $in: projectIssueIds } },
                { targetIssueId: { $in: projectIssueIds } },
              ],
            },
            { session },
          )
        : Promise.resolve(),
      LabelModel.deleteMany({ projectId: ctx.project._id }, { session }),
      ComponentModel.deleteMany({ projectId: ctx.project._id }, { session }),
      IssueModel.deleteMany({ projectId: ctx.project._id }, { session }),
      SprintModel.deleteMany({ projectId: ctx.project._id }, { session }),
      BoardModel.deleteMany({ projectId: ctx.project._id }, { session }),
      WorkflowModel.deleteMany({ projectId: ctx.project._id }, { session }),
      ProjectMemberModel.deleteMany({ projectId: ctx.project._id }, { session }),
      ProjectModel.deleteOne({ _id: ctx.project._id }, { session }),
    ]);

    await recordAuditLog({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      actorId: ctx.userId,
      action: 'project.deleted',
      entityType: 'project',
      entityId: ctx.project._id.toString(),
      previousValue: { name: ctx.project.name, key: ctx.project.key },
      session,
    });
  });

  return { deleted: true };
}

export async function cloneProject(
  wsCtx: WorkspaceAccessContext,
  sourceCtx: ProjectAccessContext,
  input: { name: string; key: string; includeMembers: boolean },
) {
  const newKey = input.key.toUpperCase().trim();
  if (await ProjectModel.exists({ workspaceId: wsCtx.workspace._id, key: newKey })) {
    throw new ConflictError(`Project key "${newKey}" already exists in this workspace`);
  }

  const [sourceWorkflow, sourceBoards, sourceMembers] = await Promise.all([
    sourceCtx.project.defaultWorkflowId
      ? WorkflowModel.findById(sourceCtx.project.defaultWorkflowId).lean()
      : WorkflowModel.findOne({ projectId: sourceCtx.project._id, isDefault: true }).lean(),
    BoardModel.find({ projectId: sourceCtx.project._id }).lean(),
    input.includeMembers
      ? ProjectMemberModel.find({ projectId: sourceCtx.project._id }).lean()
      : Promise.resolve([]),
  ]);

  const cloned = await withTransaction(async (session) => {
    const [project] = await ProjectModel.create(
      [
        {
          organizationId: wsCtx.organization._id,
          workspaceId: wsCtx.workspace._id,
          name: input.name.trim(),
          key: newKey,
          description: sourceCtx.project.description,
          leadId: wsCtx.userId,
          status: 'active',
          category: sourceCtx.project.category,
          avatar: sourceCtx.project.avatar,
          visibility: sourceCtx.project.visibility,
          settings: sourceCtx.project.settings,
          issueCounter: 0,
        },
      ],
      { session },
    );

    const statuses = sourceWorkflow?.statuses ?? createDefaultWorkflowStatuses();
    const [workflow] = await WorkflowModel.create(
      [
        {
          organizationId: wsCtx.organization._id,
          workspaceId: wsCtx.workspace._id,
          projectId: project._id,
          name: `${project.key} Workflow`,
          isDefault: true,
          statuses,
        },
      ],
      { session },
    );

    project.defaultWorkflowId = workflow._id;
    await project.save({ session });

    if (sourceBoards.length > 0) {
      await BoardModel.insertMany(
        sourceBoards.map((board) => ({
          organizationId: wsCtx.organization._id,
          workspaceId: wsCtx.workspace._id,
          projectId: project._id,
          name: board.name.replace(sourceCtx.project.name, project.name),
          type: board.type,
          columns: board.columns,
          preferences: board.preferences,
        })),
        { session },
      );
    }

    const memberRecords = new Map<string, { roleKey: string; customRoleId: Types.ObjectId | null }>();
    if (input.includeMembers) {
      for (const m of sourceMembers) {
        memberRecords.set(m.userId.toString(), {
          roleKey: m.roleKey,
          customRoleId: m.customRoleId ?? null,
        });
      }
    }
    memberRecords.set(wsCtx.userId.toString(), {
      roleKey: 'project_manager',
      customRoleId: null,
    });

    await ProjectMemberModel.insertMany(
      Array.from(memberRecords.entries()).map(([uid, role]) => ({
        organizationId: wsCtx.organization._id,
        workspaceId: wsCtx.workspace._id,
        projectId: project._id,
        userId: new Types.ObjectId(uid),
        roleKey: role.roleKey,
        customRoleId: role.customRoleId,
      })),
      { session },
    );

    await recordAuditLog({
      organizationId: wsCtx.organization._id,
      workspaceId: wsCtx.workspace._id,
      projectId: project._id,
      actorId: wsCtx.userId,
      action: 'project.cloned',
      entityType: 'project',
      entityId: project._id.toString(),
      newValue: { sourceProjectKey: sourceCtx.project.key, key: project.key },
      session,
    });

    return project;
  });

  return {
    id: cloned._id.toString(),
    name: cloned.name,
    key: cloned.key,
  };
}

export async function listProjectMembers(ctx: ProjectAccessContext) {
  const members = await ProjectMemberModel.find({ projectId: ctx.project._id })
    .sort({ joinedAt: 1 })
    .lean();
  const userIds = members.map((m) => m.userId);
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('name email avatarUrl jobTitle availability')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return members.map((m) => {
    const user = userMap.get(m.userId.toString());
    const roleName = isDefaultRoleKey(m.roleKey)
      ? DEFAULT_ROLE_DEFINITIONS[m.roleKey].name
      : m.roleKey;
    return {
      id: m._id.toString(),
      userId: m.userId.toString(),
      roleKey: m.roleKey,
      roleName,
      customRoleId: m.customRoleId?.toString() ?? null,
      permissionOverrides: m.permissionOverrides,
      joinedAt: m.joinedAt.toISOString(),
      user: user
        ? {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl,
            jobTitle: user.jobTitle,
            availability: user.availability,
          }
        : null,
    };
  });
}

export async function addProjectMember(
  ctx: ProjectAccessContext,
  input: { userId: string; roleKey: string; customRoleId?: string | null },
) {
  const targetUserId = new Types.ObjectId(input.userId);
  await assertWorkspaceMemberUser(ctx.workspace._id, targetUserId);

  if (await ProjectMemberModel.exists({ projectId: ctx.project._id, userId: targetUserId })) {
    throw new ConflictError('User is already a member of this project');
  }

  const customRoleId = input.customRoleId ? new Types.ObjectId(input.customRoleId) : null;
  const targetRole = await getRoleRankAndPermissions(
    ctx.workspace._id,
    input.roleKey,
    customRoleId,
  );
  assertCanAssignRole(ctx.rank, targetRole.rank);

  const member = await ProjectMemberModel.create({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    userId: targetUserId,
    roleKey: targetRole.customRole ? targetRole.customRole.key : input.roleKey,
    customRoleId: targetRole.customRole?._id ?? null,
  });

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'project.member_added',
    entityType: 'project_member',
    entityId: member._id.toString(),
    newValue: { userId: input.userId, roleKey: member.roleKey },
  });

  return { id: member._id.toString(), userId: input.userId, roleKey: member.roleKey };
}

export async function updateProjectMember(
  ctx: ProjectAccessContext,
  memberId: string,
  input: {
    roleKey?: string;
    customRoleId?: string | null;
    permissionOverrides?: { allow: Permission[]; deny: Permission[] };
  },
) {
  if (!Types.ObjectId.isValid(memberId)) {
    throw new NotFoundError('Project member not found');
  }

  const member = await ProjectMemberModel.findOne({
    _id: new Types.ObjectId(memberId),
    projectId: ctx.project._id,
  });
  if (!member) {
    throw new NotFoundError('Project member not found');
  }

  if (input.roleKey !== undefined || input.customRoleId !== undefined) {
    const nextCustomRoleId =
      input.customRoleId === null
        ? null
        : input.customRoleId
          ? new Types.ObjectId(input.customRoleId)
          : member.customRoleId;
    const nextRoleKey = input.roleKey ?? member.roleKey;
    const targetRole = await getRoleRankAndPermissions(
      ctx.workspace._id,
      nextRoleKey,
      nextCustomRoleId,
    );
    assertCanAssignRole(ctx.rank, targetRole.rank);

    member.roleKey = targetRole.customRole ? targetRole.customRole.key : nextRoleKey;
    member.customRoleId = targetRole.customRole?._id ?? null;
  }

  if (input.permissionOverrides) {
    member.permissionOverrides = input.permissionOverrides;
  }

  await member.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'project.member_updated',
    entityType: 'project_member',
    entityId: member._id.toString(),
    newValue: { roleKey: member.roleKey },
  });

  return { id: member._id.toString(), roleKey: member.roleKey };
}

export async function removeProjectMember(ctx: ProjectAccessContext, memberId: string) {
  if (!Types.ObjectId.isValid(memberId)) {
    throw new NotFoundError('Project member not found');
  }

  const member = await ProjectMemberModel.findOne({
    _id: new Types.ObjectId(memberId),
    projectId: ctx.project._id,
  });
  if (!member) {
    throw new NotFoundError('Project member not found');
  }

  if (member.userId.equals(ctx.project.leadId)) {
    throw new ForbiddenError('Assign a new project lead before removing the current lead');
  }

  await ProjectMemberModel.deleteOne({ _id: member._id });

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'project.member_removed',
    entityType: 'project_member',
    entityId: member._id.toString(),
    previousValue: { userId: member.userId.toString() },
  });

  return { removed: true };
}

export async function listProjectActivity(ctx: ProjectAccessContext, query: PaginationQuery) {
  const filter = {
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
  };

  return executePaginatedQuery({
    page: query.page,
    limit: query.limit,
    countTotal: () => AuditLogModel.countDocuments(filter),
    fetchItems: async (skip, limit) => {
      const logs = await AuditLogModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();
      const actorIds = Array.from(new Set(logs.map((l) => l.actorId)));
      const actors = await UserModel.find({ _id: { $in: actorIds } })
        .select('name email avatarUrl')
        .lean();
      const actorMap = new Map(actors.map((a) => [a._id.toString(), a]));

      return logs.map((log) => {
        const actor = actorMap.get(log.actorId.toString());
        return {
          id: log._id.toString(),
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          createdAt: log.createdAt.toISOString(),
          actor: actor
            ? {
                id: actor._id.toString(),
                name: actor.name,
                email: actor.email,
                avatarUrl: actor.avatarUrl,
              }
            : null,
        };
      });
    },
  });
}
