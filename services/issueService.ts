import { Types, type QueryFilter } from 'mongoose';
import { ForbiddenError, ValidationError } from '@/lib/api/errors';
import { requireProjectAccess, type ProjectAccessContext } from '@/lib/auth/rbac';
import { withTransaction } from '@/lib/db/mongoose';
import { executePaginatedQuery } from '@/lib/db/pagination';
import type {
  CloneIssueInput,
  CreateIssueInput,
  ListIssuesQuery,
  MoveIssueInput,
  UpdateIssueInput,
} from '@/lib/validation/issue';
import { sanitizeRichText } from '@/lib/validation/sanitize';
import { ComponentModel } from '@/models/Component';
import { IssueModel, type IIssue } from '@/models/Issue';
import { IssueActivityModel } from '@/models/IssueActivity';
import { IssueCommentModel } from '@/models/IssueComment';
import { IssueLinkModel } from '@/models/IssueLink';
import { LabelModel } from '@/models/Label';
import { allocateNextIssueKey } from '@/models/Project';
import { SprintModel } from '@/models/Sprint';
import { recordAuditLog } from '@/services/auditService';
import {
  assertWorkspaceUsers,
  getProjectWorkflow,
  loadUserSummaryMap,
  recordIssueActivity,
  resolveProjectIssue,
  resolveWorkflowStatus,
  type UserSummary,
} from '@/services/issueHelpers';

export interface SerializedIssueSummary {
  id: string;
  projectId: string;
  issueNumber: number;
  key: string;
  type: IIssue['type'];
  title: string;
  statusId: string;
  statusName: string;
  statusCategory: IIssue['statusCategory'];
  priority: IIssue['priority'];
  assignee: UserSummary | null;
  reporter: UserSummary | null;
  epicId: string | null;
  parentId: string | null;
  sprintId: string | null;
  labelIds: string[];
  componentIds: string[];
  watcherCount: number;
  isWatching: boolean;
  storyPoints: number | null;
  startDate: string | null;
  dueDate: string | null;
  estimatedMinutes: number | null;
  loggedMinutes: number;
  resolvedAt: string | null;
  epicColor: string | null;
  createdAt: string;
  updatedAt: string;
}

function serializeIssue(
  issue: Pick<
    IIssue,
    | '_id'
    | 'projectId'
    | 'issueNumber'
    | 'key'
    | 'type'
    | 'title'
    | 'statusId'
    | 'statusName'
    | 'statusCategory'
    | 'priority'
    | 'assigneeId'
    | 'reporterId'
    | 'epicId'
    | 'parentId'
    | 'sprintId'
    | 'labelIds'
    | 'componentIds'
    | 'watcherIds'
    | 'storyPoints'
    | 'startDate'
    | 'dueDate'
    | 'estimatedMinutes'
    | 'loggedMinutes'
    | 'resolvedAt'
    | 'epicColor'
    | 'createdAt'
    | 'updatedAt'
  >,
  userMap: Map<string, UserSummary>,
  currentUserId: string,
): SerializedIssueSummary {
  return {
    id: issue._id.toString(),
    projectId: issue.projectId.toString(),
    issueNumber: issue.issueNumber,
    key: issue.key,
    type: issue.type,
    title: issue.title,
    statusId: issue.statusId,
    statusName: issue.statusName,
    statusCategory: issue.statusCategory,
    priority: issue.priority,
    assignee: issue.assigneeId ? userMap.get(issue.assigneeId.toString()) ?? null : null,
    reporter: userMap.get(issue.reporterId.toString()) ?? null,
    epicId: issue.epicId ? issue.epicId.toString() : null,
    parentId: issue.parentId ? issue.parentId.toString() : null,
    sprintId: issue.sprintId ? issue.sprintId.toString() : null,
    labelIds: (issue.labelIds ?? []).map((id) => id.toString()),
    componentIds: (issue.componentIds ?? []).map((id) => id.toString()),
    watcherCount: (issue.watcherIds ?? []).length,
    isWatching: (issue.watcherIds ?? []).some((id) => id.toString() === currentUserId),
    storyPoints: issue.storyPoints ?? null,
    startDate: issue.startDate ? issue.startDate.toISOString() : null,
    dueDate: issue.dueDate ? issue.dueDate.toISOString() : null,
    estimatedMinutes: issue.estimatedMinutes ?? null,
    loggedMinutes: issue.loggedMinutes ?? 0,
    resolvedAt: issue.resolvedAt ? issue.resolvedAt.toISOString() : null,
    epicColor: issue.epicColor ?? null,
    createdAt: issue.createdAt.toISOString(),
    updatedAt: issue.updatedAt.toISOString(),
  };
}

async function validateProjectRefs(
  ctx: ProjectAccessContext,
  refs: {
    assigneeId?: string | null;
    watcherIds?: string[];
    epicId?: string | null;
    parentId?: string | null;
    sprintId?: string | null;
    labelIds?: string[];
    componentIds?: string[];
  },
  selfIssueId?: Types.ObjectId,
) {
  const usersToCheck: string[] = [];
  if (refs.assigneeId) usersToCheck.push(refs.assigneeId);
  if (refs.watcherIds) usersToCheck.push(...refs.watcherIds);
  if (usersToCheck.length > 0) {
    await assertWorkspaceUsers(ctx.organization._id, ctx.workspace._id, usersToCheck);
  }

  if (refs.epicId) {
    if (selfIssueId && refs.epicId === selfIssueId.toString()) {
      throw new ValidationError('An issue cannot be its own epic');
    }
    const epic = await IssueModel.findOne({
      _id: new Types.ObjectId(refs.epicId),
      projectId: ctx.project._id,
      type: 'epic',
    }).lean();
    if (!epic) {
      throw new ValidationError('Referenced epic not found in this project');
    }
  }

  if (refs.parentId) {
    if (selfIssueId && refs.parentId === selfIssueId.toString()) {
      throw new ValidationError('An issue cannot be its own parent');
    }
    const parent = await IssueModel.findOne({
      _id: new Types.ObjectId(refs.parentId),
      projectId: ctx.project._id,
    }).lean();
    if (!parent) {
      throw new ValidationError('Referenced parent issue not found in this project');
    }
  }

  if (refs.sprintId) {
    const sprint = await SprintModel.findOne({
      _id: new Types.ObjectId(refs.sprintId),
      projectId: ctx.project._id,
    }).lean();
    if (!sprint) {
      throw new ValidationError('Referenced sprint not found in this project');
    }
  }

  if (refs.labelIds && refs.labelIds.length > 0) {
    const labelObjectIds = refs.labelIds.map((id) => new Types.ObjectId(id));
    const count = await LabelModel.countDocuments({
      _id: { $in: labelObjectIds },
      workspaceId: ctx.workspace._id,
      $or: [{ projectId: ctx.project._id }, { projectId: null }],
    });
    if (count !== new Set(refs.labelIds).size) {
      throw new ValidationError('One or more labels do not belong to this project');
    }
  }

  if (refs.componentIds && refs.componentIds.length > 0) {
    const componentObjectIds = refs.componentIds.map((id) => new Types.ObjectId(id));
    const count = await ComponentModel.countDocuments({
      _id: { $in: componentObjectIds },
      projectId: ctx.project._id,
    });
    if (count !== new Set(refs.componentIds).size) {
      throw new ValidationError('One or more components do not belong to this project');
    }
  }
}

export async function listProjectIssues(ctx: ProjectAccessContext, query: ListIssuesQuery) {
  const filter: QueryFilter<IIssue> = {
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
  };

  if (query.type) filter.type = query.type;
  if (query.statusId) filter.statusId = query.statusId;
  if (query.statusCategory) filter.statusCategory = query.statusCategory;
  if (query.priority) filter.priority = query.priority;
  if (query.assigneeId === 'unassigned') {
    filter.assigneeId = null;
  } else if (query.assigneeId) {
    filter.assigneeId = new Types.ObjectId(query.assigneeId);
  }
  if (query.reporterId) filter.reporterId = new Types.ObjectId(query.reporterId);
  if (query.epicId) filter.epicId = new Types.ObjectId(query.epicId);
  if (query.parentId) filter.parentId = new Types.ObjectId(query.parentId);
  if (query.sprintId === 'backlog') {
    filter.sprintId = null;
  } else if (query.sprintId) {
    filter.sprintId = new Types.ObjectId(query.sprintId);
  }
  if (query.labelId) filter.labelIds = new Types.ObjectId(query.labelId);
  if (query.componentId) filter.componentIds = new Types.ObjectId(query.componentId);
  if (query.watcherId) filter.watcherIds = new Types.ObjectId(query.watcherId);
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ key: regex }, { title: regex }];
  }

  const allowedSortFields = new Set([
    'createdAt',
    'updatedAt',
    'issueNumber',
    'priority',
    'dueDate',
    'title',
  ]);
  const sortField = query.sortBy && allowedSortFields.has(query.sortBy) ? query.sortBy : 'createdAt';
  const sortDir = query.sortOrder === 'asc' ? 1 : -1;

  const { items, meta } = await executePaginatedQuery({
    page: query.page,
    limit: query.limit,
    countTotal: () => IssueModel.countDocuments(filter),
    fetchItems: (skip, limit) =>
      IssueModel.find(filter)
        .sort({ [sortField]: sortDir, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
  });

  const userIds: Types.ObjectId[] = [];
  for (const item of items) {
    if (item.assigneeId) userIds.push(item.assigneeId);
    userIds.push(item.reporterId);
  }
  const userMap = await loadUserSummaryMap(userIds);
  const currentUserId = ctx.userId.toString();

  return {
    items: items.map((item) => serializeIssue(item, userMap, currentUserId)),
    meta,
  };
}

export async function createIssue(ctx: ProjectAccessContext, input: CreateIssueInput) {
  if (input.assigneeId && !ctx.permissions.has('issues:assign')) {
    throw new ForbiddenError('Missing required permission: issues:assign');
  }

  const workflow = await getProjectWorkflow(ctx.project);
  const status = resolveWorkflowStatus(workflow, input.statusId);

  if (input.startDate && input.dueDate && input.startDate.getTime() > input.dueDate.getTime()) {
    throw new ValidationError('Start date cannot be after due date');
  }

  await validateProjectRefs(ctx, {
    assigneeId: input.assigneeId,
    watcherIds: input.watcherIds,
    epicId: input.epicId,
    parentId: input.parentId,
    sprintId: input.sprintId,
    labelIds: input.labelIds,
    componentIds: input.componentIds,
  });

  const cleanDescription = sanitizeRichText(input.description ?? '');
  const cleanAcceptanceCriteria = sanitizeRichText(input.acceptanceCriteria ?? '');

  const watcherIdSet = new Set<string>([ctx.userId.toString(), ...(input.watcherIds ?? [])]);
  if (input.assigneeId) watcherIdSet.add(input.assigneeId);

  const created = await withTransaction(async (session) => {
    const { issueNumber, key } = await allocateNextIssueKey(ctx.project._id, session);

    const [issue] = await IssueModel.create(
      [
        {
          organizationId: ctx.organization._id,
          workspaceId: ctx.workspace._id,
          projectId: ctx.project._id,
          issueNumber,
          key,
          type: input.type,
          title: input.title,
          description: cleanDescription,
          acceptanceCriteria: cleanAcceptanceCriteria,
          statusId: status.id,
          statusName: status.name,
          statusCategory: status.category,
          priority: input.priority,
          assigneeId: input.assigneeId ? new Types.ObjectId(input.assigneeId) : null,
          reporterId: ctx.userId,
          sprintId: input.sprintId ? new Types.ObjectId(input.sprintId) : null,
          epicId: input.epicId ? new Types.ObjectId(input.epicId) : null,
          parentId: input.parentId ? new Types.ObjectId(input.parentId) : null,
          labelIds: (input.labelIds ?? []).map((id) => new Types.ObjectId(id)),
          componentIds: (input.componentIds ?? []).map((id) => new Types.ObjectId(id)),
          watcherIds: Array.from(watcherIdSet).map((id) => new Types.ObjectId(id)),
          storyPoints: input.storyPoints ?? null,
          startDate: input.startDate ?? null,
          dueDate: input.dueDate ?? null,
          estimatedMinutes: input.estimatedMinutes ?? null,
          rank: issueNumber * 1000,
          resolvedAt: status.category === 'done' ? new Date() : null,
          epicColor: input.epicColor,
        },
      ],
      { session },
    );

    await Promise.all([
      recordIssueActivity({
        organizationId: ctx.organization._id,
        workspaceId: ctx.workspace._id,
        projectId: ctx.project._id,
        issueId: issue._id,
        actorId: ctx.userId,
        action: 'issue.created',
        toValue: { key: issue.key, title: issue.title, type: issue.type },
        session,
      }),
      recordAuditLog({
        organizationId: ctx.organization._id,
        workspaceId: ctx.workspace._id,
        projectId: ctx.project._id,
        actorId: ctx.userId,
        action: 'issue.created',
        entityType: 'issue',
        entityId: issue._id.toString(),
        newValue: { key: issue.key, title: issue.title, type: issue.type },
        session,
      }),
    ]);

    return issue;
  });

  const userMap = await loadUserSummaryMap([created.assigneeId, created.reporterId]);
  return serializeIssue(created, userMap, ctx.userId.toString());
}

export async function getIssueDetails(ctx: ProjectAccessContext, issueIdOrKey: string) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  const workflow = await getProjectWorkflow(ctx.project);

  const [subtasks, parentIssue, epicIssue, labels, components, userMap] = await Promise.all([
    IssueModel.find({ projectId: ctx.project._id, parentId: issue._id })
      .sort({ rank: 1, issueNumber: 1 })
      .lean(),
    issue.parentId
      ? IssueModel.findById(issue.parentId).select('key title type statusName statusCategory').lean()
      : null,
    issue.epicId
      ? IssueModel.findById(issue.epicId).select('key title epicColor statusName').lean()
      : null,
    issue.labelIds.length > 0
      ? LabelModel.find({ _id: { $in: issue.labelIds } }).lean()
      : Promise.resolve([]),
    issue.componentIds.length > 0
      ? ComponentModel.find({ _id: { $in: issue.componentIds } }).lean()
      : Promise.resolve([]),
    loadUserSummaryMap([
      issue.assigneeId,
      issue.reporterId,
      ...issue.watcherIds,
    ]),
  ]);

  const subtaskAssigneeMap = await loadUserSummaryMap(subtasks.map((s) => s.assigneeId));

  return {
    ...serializeIssue(issue, userMap, ctx.userId.toString()),
    description: issue.description,
    acceptanceCriteria: issue.acceptanceCriteria ?? '',
    resolution: issue.resolution ?? null,
    watchers: issue.watcherIds
      .map((id) => userMap.get(id.toString()))
      .filter((u): u is UserSummary => Boolean(u)),
    labels: labels.map((l) => ({
      id: l._id.toString(),
      name: l.name,
      color: l.color,
      description: l.description ?? '',
    })),
    components: components.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      description: c.description ?? '',
    })),
    parentIssue: parentIssue
      ? {
          id: parentIssue._id.toString(),
          key: parentIssue.key,
          title: parentIssue.title,
          type: parentIssue.type,
          statusName: parentIssue.statusName,
          statusCategory: parentIssue.statusCategory,
        }
      : null,
    epicIssue: epicIssue
      ? {
          id: epicIssue._id.toString(),
          key: epicIssue.key,
          title: epicIssue.title,
          epicColor: epicIssue.epicColor ?? '#7C3AED',
          statusName: epicIssue.statusName,
        }
      : null,
    subtasks: subtasks.map((s) => ({
      id: s._id.toString(),
      key: s.key,
      type: s.type,
      title: s.title,
      statusId: s.statusId,
      statusName: s.statusName,
      statusCategory: s.statusCategory,
      priority: s.priority,
      assignee: s.assigneeId ? subtaskAssigneeMap.get(s.assigneeId.toString()) ?? null : null,
    })),
    workflowStatuses: workflow.statuses,
  };
}

export async function updateIssue(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  input: UpdateIssueInput,
) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);

  if (input.statusId !== undefined && input.statusId !== issue.statusId) {
    if (!ctx.permissions.has('issues:transition')) {
      throw new ForbiddenError('Missing required permission: issues:transition');
    }
  }
  if (
    input.assigneeId !== undefined &&
    (input.assigneeId ?? null) !== (issue.assigneeId ? issue.assigneeId.toString() : null)
  ) {
    if (!ctx.permissions.has('issues:assign')) {
      throw new ForbiddenError('Missing required permission: issues:assign');
    }
  }

  const nextStart = input.startDate !== undefined ? input.startDate : issue.startDate ?? null;
  const nextDue = input.dueDate !== undefined ? input.dueDate : issue.dueDate ?? null;
  if (nextStart && nextDue && nextStart.getTime() > nextDue.getTime()) {
    throw new ValidationError('Start date cannot be after due date');
  }

  await validateProjectRefs(
    ctx,
    {
      assigneeId: input.assigneeId,
      watcherIds: input.watcherIds,
      epicId: input.epicId,
      parentId: input.parentId,
      sprintId: input.sprintId,
      labelIds: input.labelIds,
      componentIds: input.componentIds,
    },
    issue._id,
  );

  const activities: Array<{ field: string; fromValue: unknown; toValue: unknown; action: string }> = [];

  if (input.type !== undefined && input.type !== issue.type) {
    activities.push({ field: 'type', fromValue: issue.type, toValue: input.type, action: 'issue.updated' });
    issue.type = input.type;
  }
  if (input.title !== undefined && input.title !== issue.title) {
    activities.push({ field: 'title', fromValue: issue.title, toValue: input.title, action: 'issue.updated' });
    issue.title = input.title;
  }
  if (input.description !== undefined) {
    const cleanDesc = sanitizeRichText(input.description);
    if (cleanDesc !== issue.description) {
      activities.push({ field: 'description', fromValue: 'updated', toValue: 'updated', action: 'issue.updated' });
      issue.description = cleanDesc;
    }
  }
  if (input.acceptanceCriteria !== undefined) {
    const cleanCriteria = sanitizeRichText(input.acceptanceCriteria);
    if (cleanCriteria !== (issue.acceptanceCriteria ?? '')) {
      activities.push({
        field: 'acceptanceCriteria',
        fromValue: 'updated',
        toValue: 'updated',
        action: 'issue.updated',
      });
      issue.acceptanceCriteria = cleanCriteria;
    }
  }
  if (input.statusId !== undefined && input.statusId !== issue.statusId) {
    const workflow = await getProjectWorkflow(ctx.project);
    const nextStatus = resolveWorkflowStatus(workflow, input.statusId);
    activities.push({
      field: 'status',
      fromValue: issue.statusName,
      toValue: nextStatus.name,
      action: 'issue.status_changed',
    });
    issue.statusId = nextStatus.id;
    issue.statusName = nextStatus.name;
    issue.statusCategory = nextStatus.category;
    if (nextStatus.category === 'done') {
      issue.resolvedAt = new Date();
    } else {
      issue.resolvedAt = null;
    }
  }
  if (input.priority !== undefined && input.priority !== issue.priority) {
    activities.push({
      field: 'priority',
      fromValue: issue.priority,
      toValue: input.priority,
      action: 'issue.updated',
    });
    issue.priority = input.priority;
  }
  if (input.assigneeId !== undefined) {
    const prevId = issue.assigneeId ? issue.assigneeId.toString() : null;
    const nextId = input.assigneeId ?? null;
    if (prevId !== nextId) {
      activities.push({
        field: 'assignee',
        fromValue: prevId,
        toValue: nextId,
        action: 'issue.assigned',
      });
      issue.assigneeId = nextId ? new Types.ObjectId(nextId) : null;
      if (nextId && !issue.watcherIds.some((w) => w.toString() === nextId)) {
        issue.watcherIds.push(new Types.ObjectId(nextId));
      }
    }
  }
  if (input.sprintId !== undefined) {
    const prevId = issue.sprintId ? issue.sprintId.toString() : null;
    const nextId = input.sprintId ?? null;
    if (prevId !== nextId) {
      activities.push({ field: 'sprint', fromValue: prevId, toValue: nextId, action: 'issue.updated' });
      issue.sprintId = nextId ? new Types.ObjectId(nextId) : null;
    }
  }
  if (input.epicId !== undefined) {
    const prevId = issue.epicId ? issue.epicId.toString() : null;
    const nextId = input.epicId ?? null;
    if (prevId !== nextId) {
      activities.push({ field: 'epic', fromValue: prevId, toValue: nextId, action: 'issue.updated' });
      issue.epicId = nextId ? new Types.ObjectId(nextId) : null;
    }
  }
  if (input.parentId !== undefined) {
    const prevId = issue.parentId ? issue.parentId.toString() : null;
    const nextId = input.parentId ?? null;
    if (prevId !== nextId) {
      activities.push({ field: 'parent', fromValue: prevId, toValue: nextId, action: 'issue.updated' });
      issue.parentId = nextId ? new Types.ObjectId(nextId) : null;
    }
  }
  if (input.labelIds !== undefined) {
    issue.labelIds = input.labelIds.map((id) => new Types.ObjectId(id));
    activities.push({ field: 'labels', fromValue: null, toValue: input.labelIds, action: 'issue.updated' });
  }
  if (input.componentIds !== undefined) {
    issue.componentIds = input.componentIds.map((id) => new Types.ObjectId(id));
    activities.push({
      field: 'components',
      fromValue: null,
      toValue: input.componentIds,
      action: 'issue.updated',
    });
  }
  if (input.watcherIds !== undefined) {
    issue.watcherIds = Array.from(new Set(input.watcherIds)).map((id) => new Types.ObjectId(id));
    activities.push({ field: 'watchers', fromValue: null, toValue: input.watcherIds.length, action: 'issue.updated' });
  }
  if (input.storyPoints !== undefined && input.storyPoints !== (issue.storyPoints ?? null)) {
    activities.push({
      field: 'storyPoints',
      fromValue: issue.storyPoints ?? null,
      toValue: input.storyPoints,
      action: 'issue.updated',
    });
    issue.storyPoints = input.storyPoints;
  }
  if (input.startDate !== undefined) {
    issue.startDate = input.startDate ?? null;
    activities.push({ field: 'startDate', fromValue: null, toValue: input.startDate, action: 'issue.updated' });
  }
  if (input.dueDate !== undefined) {
    issue.dueDate = input.dueDate ?? null;
    activities.push({ field: 'dueDate', fromValue: null, toValue: input.dueDate, action: 'issue.updated' });
  }
  if (input.estimatedMinutes !== undefined) {
    issue.estimatedMinutes = input.estimatedMinutes;
    activities.push({
      field: 'estimatedMinutes',
      fromValue: null,
      toValue: input.estimatedMinutes,
      action: 'issue.updated',
    });
  }
  if (input.resolution !== undefined) {
    issue.resolution = input.resolution ?? undefined;
    activities.push({ field: 'resolution', fromValue: null, toValue: input.resolution, action: 'issue.updated' });
  }
  if (input.epicColor !== undefined) {
    issue.epicColor = input.epicColor;
  }

  await withTransaction(async (session) => {
    await issue.save({ session });
    for (const act of activities) {
      await recordIssueActivity({
        organizationId: ctx.organization._id,
        workspaceId: ctx.workspace._id,
        projectId: ctx.project._id,
        issueId: issue._id,
        actorId: ctx.userId,
        action: act.action,
        field: act.field,
        fromValue: act.fromValue,
        toValue: act.toValue,
        session,
      });
    }
  });

  return getIssueDetails(ctx, issue._id.toString());
}

export async function deleteIssue(ctx: ProjectAccessContext, issueIdOrKey: string) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);

  await withTransaction(async (session) => {
    await Promise.all([
      IssueModel.updateMany({ parentId: issue._id }, { $set: { parentId: null } }, { session }),
      IssueModel.updateMany({ epicId: issue._id }, { $set: { epicId: null } }, { session }),
      IssueCommentModel.deleteMany({ issueId: issue._id }, { session }),
      IssueActivityModel.deleteMany({ issueId: issue._id }, { session }),
      IssueLinkModel.deleteMany(
        { $or: [{ sourceIssueId: issue._id }, { targetIssueId: issue._id }] },
        { session },
      ),
      IssueModel.deleteOne({ _id: issue._id }, { session }),
    ]);

    await recordAuditLog({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      actorId: ctx.userId,
      action: 'issue.deleted',
      entityType: 'issue',
      entityId: issue._id.toString(),
      previousValue: { key: issue.key, title: issue.title },
      session,
    });
  });

  return { deleted: true, key: issue.key };
}

export async function cloneIssue(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  input: CloneIssueInput,
) {
  const source = await resolveProjectIssue(ctx, issueIdOrKey);
  const workflow = await getProjectWorkflow(ctx.project);
  const initialStatus = resolveWorkflowStatus(workflow);

  const cloned = await withTransaction(async (session) => {
    const { issueNumber, key } = await allocateNextIssueKey(ctx.project._id, session);

    const [created] = await IssueModel.create(
      [
        {
          organizationId: ctx.organization._id,
          workspaceId: ctx.workspace._id,
          projectId: ctx.project._id,
          issueNumber,
          key,
          type: source.type,
          title: input.title ?? `${source.title} (Copy)`,
          description: source.description,
          acceptanceCriteria: source.acceptanceCriteria,
          statusId: initialStatus.id,
          statusName: initialStatus.name,
          statusCategory: initialStatus.category,
          priority: source.priority,
          assigneeId: source.assigneeId ?? null,
          reporterId: ctx.userId,
          epicId: source.epicId ?? null,
          parentId: source.parentId ?? null,
          labelIds: source.labelIds,
          componentIds: source.componentIds,
          watcherIds: [ctx.userId],
          storyPoints: source.storyPoints ?? null,
          estimatedMinutes: source.estimatedMinutes ?? null,
          epicColor: source.epicColor,
        },
      ],
      { session },
    );

    if (input.includeSubtasks) {
      const subtasks = await IssueModel.find({ parentId: source._id }).lean();
      for (const sub of subtasks) {
        const subKey = await allocateNextIssueKey(ctx.project._id, session);
        await IssueModel.create(
          [
            {
              organizationId: ctx.organization._id,
              workspaceId: ctx.workspace._id,
              projectId: ctx.project._id,
              issueNumber: subKey.issueNumber,
              key: subKey.key,
              type: 'subtask',
              title: sub.title,
              description: sub.description,
              statusId: initialStatus.id,
              statusName: initialStatus.name,
              statusCategory: initialStatus.category,
              priority: sub.priority,
              assigneeId: sub.assigneeId ?? null,
              reporterId: ctx.userId,
              parentId: created._id,
              watcherIds: [ctx.userId],
            },
          ],
          { session },
        );
      }
    }

    if (input.includeLinks) {
      const links = await IssueLinkModel.find({ sourceIssueId: source._id }).lean();
      for (const link of links) {
        await IssueLinkModel.create(
          [
            {
              organizationId: ctx.organization._id,
              workspaceId: ctx.workspace._id,
              sourceIssueId: created._id,
              targetIssueId: link.targetIssueId,
              linkType: link.linkType,
              createdById: ctx.userId,
            },
          ],
          { session },
        );
      }
    }

    await recordIssueActivity({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      issueId: created._id,
      actorId: ctx.userId,
      action: 'issue.cloned',
      fromValue: source.key,
      toValue: created.key,
      session,
    });

    return created;
  });

  return getIssueDetails(ctx, cloned._id.toString());
}

export async function moveIssueToProject(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  input: MoveIssueInput,
) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  const targetCtx = await requireProjectAccess(ctx, input.targetProjectId, 'issues:create');

  if (targetCtx.project._id.equals(ctx.project._id)) {
    throw new ValidationError('Issue is already in the selected target project');
  }

  const targetWorkflow = await getProjectWorkflow(targetCtx.project);
  const targetStatus = resolveWorkflowStatus(targetWorkflow, input.targetStatusId);
  const previousKey = issue.key;

  const moved = await withTransaction(async (session) => {
    const { issueNumber, key } = await allocateNextIssueKey(targetCtx.project._id, session);

    issue.projectId = targetCtx.project._id;
    issue.issueNumber = issueNumber;
    issue.key = key;
    issue.statusId = targetStatus.id;
    issue.statusName = targetStatus.name;
    issue.statusCategory = targetStatus.category;
    issue.sprintId = null;
    issue.epicId = null;
    issue.parentId = null;
    issue.componentIds = [];
    if (targetStatus.category === 'done' && !issue.resolvedAt) {
      issue.resolvedAt = new Date();
    } else if (targetStatus.category !== 'done') {
      issue.resolvedAt = null;
    }

    await Promise.all([
      issue.save({ session }),
      IssueCommentModel.updateMany(
        { issueId: issue._id },
        { $set: { projectId: targetCtx.project._id } },
        { session },
      ),
      IssueActivityModel.updateMany(
        { issueId: issue._id },
        { $set: { projectId: targetCtx.project._id } },
        { session },
      ),
      IssueModel.updateMany({ parentId: issue._id }, { $set: { parentId: null } }, { session }),
      IssueModel.updateMany({ epicId: issue._id }, { $set: { epicId: null } }, { session }),
      recordIssueActivity({
        organizationId: ctx.organization._id,
        workspaceId: ctx.workspace._id,
        projectId: targetCtx.project._id,
        issueId: issue._id,
        actorId: ctx.userId,
        action: 'issue.moved',
        field: 'project',
        fromValue: `${ctx.project.key} (${previousKey})`,
        toValue: `${targetCtx.project.key} (${key})`,
        session,
      }),
    ]);

    return issue;
  });

  return {
    id: moved._id.toString(),
    previousKey,
    key: moved.key,
    targetProjectKey: targetCtx.project.key,
    targetProjectId: targetCtx.project._id.toString(),
  };
}

export async function toggleWatchIssue(ctx: ProjectAccessContext, issueIdOrKey: string) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  const currentId = ctx.userId.toString();
  const isWatching = issue.watcherIds.some((id) => id.toString() === currentId);

  if (isWatching) {
    issue.watcherIds = issue.watcherIds.filter((id) => id.toString() !== currentId);
  } else {
    issue.watcherIds.push(ctx.userId);
  }

  await issue.save();

  await recordIssueActivity({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    issueId: issue._id,
    actorId: ctx.userId,
    action: isWatching ? 'issue.unwatched' : 'issue.watched',
  });

  const userMap = await loadUserSummaryMap(issue.watcherIds);
  return {
    isWatching: !isWatching,
    watcherCount: issue.watcherIds.length,
    watchers: issue.watcherIds
      .map((id) => userMap.get(id.toString()))
      .filter((u): u is UserSummary => Boolean(u)),
  };
}

export async function listIssueActivity(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  page: number,
  limit: number,
) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);

  const { items, meta } = await executePaginatedQuery({
    page,
    limit,
    countTotal: () => IssueActivityModel.countDocuments({ issueId: issue._id }),
    fetchItems: (skip, pageLimit) =>
      IssueActivityModel.find({ issueId: issue._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageLimit)
        .lean(),
  });

  const actorMap = await loadUserSummaryMap(items.map((item) => item.actorId));

  return {
    items: items.map((item) => ({
      id: item._id.toString(),
      action: item.action,
      field: item.field ?? null,
      fromValue: item.fromValue ?? null,
      toValue: item.toValue ?? null,
      actor: actorMap.get(item.actorId.toString()) ?? null,
      createdAt: item.createdAt.toISOString(),
    })),
    meta,
  };
}
