import { Types } from 'mongoose';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/api/errors';
import type { ProjectAccessContext } from '@/lib/auth/rbac';
import { withTransaction } from '@/lib/db/mongoose';
import type {
  CompleteSprintInput,
  CreateSprintInput,
  StartSprintInput,
  UpdateSprintInput,
} from '@/lib/validation/boardSprint';
import { IssueModel } from '@/models/Issue';
import { SprintModel } from '@/models/Sprint';
import { recordAuditLog } from '@/services/auditService';
import {
  getProjectWorkflow,
  loadUserSummaryMap,
  recordIssueActivity,
} from '@/services/issueHelpers';

export async function listProjectSprints(ctx: ProjectAccessContext) {
  const [sprints, issues] = await Promise.all([
    SprintModel.find({ projectId: ctx.project._id })
      .sort({ status: 1, startDate: -1, createdAt: -1 })
      .lean(),
    IssueModel.find({ projectId: ctx.project._id, sprintId: { $ne: null } })
      .select('sprintId statusCategory storyPoints')
      .lean(),
  ]);

  const metricsMap = new Map<
    string,
    { issueCount: number; doneIssueCount: number; totalPoints: number; completedPoints: number }
  >();

  for (const issue of issues) {
    if (!issue.sprintId) continue;
    const key = issue.sprintId.toString();
    const current = metricsMap.get(key) ?? {
      issueCount: 0,
      doneIssueCount: 0,
      totalPoints: 0,
      completedPoints: 0,
    };
    current.issueCount += 1;
    const pts = issue.storyPoints ?? 0;
    current.totalPoints += pts;
    if (issue.statusCategory === 'done') {
      current.doneIssueCount += 1;
      current.completedPoints += pts;
    }
    metricsMap.set(key, current);
  }

  return sprints.map((s) => {
    const metrics = metricsMap.get(s._id.toString()) ?? {
      issueCount: 0,
      doneIssueCount: 0,
      totalPoints: 0,
      completedPoints: 0,
    };
    return {
      id: s._id.toString(),
      name: s.name,
      goal: s.goal ?? '',
      status: s.status,
      startDate: s.startDate ? s.startDate.toISOString() : null,
      endDate: s.endDate ? s.endDate.toISOString() : null,
      capacityPoints: s.capacityPoints ?? null,
      completedAt: s.completedAt ? s.completedAt.toISOString() : null,
      ...metrics,
    };
  });
}

export async function getProjectBacklog(ctx: ProjectAccessContext) {
  const [sprints, completedSprints, workflow, epics] = await Promise.all([
    SprintModel.find({
      projectId: ctx.project._id,
      status: { $in: ['active', 'planned'] },
    })
      .sort({ status: 1, createdAt: 1 })
      .lean(),
    SprintModel.find({
      projectId: ctx.project._id,
      status: 'completed',
    })
      .select('_id name completedAt')
      .sort({ completedAt: -1 })
      .limit(10)
      .lean(),
    getProjectWorkflow(ctx.project),
    IssueModel.find({ projectId: ctx.project._id, type: 'epic' })
      .sort({ issueNumber: 1 })
      .select('key title statusName statusCategory epicColor')
      .lean(),
  ]);

  const completedIds = completedSprints.map((s) => s._id);
  const issues = await IssueModel.find({
    projectId: ctx.project._id,
    ...(completedIds.length > 0 ? { sprintId: { $nin: completedIds } } : {}),
  })
    .sort({ rank: 1, issueNumber: 1 })
    .lean();

  const userMap = await loadUserSummaryMap(issues.map((i) => i.assigneeId));
  const epicMap = new Map(epics.map((e) => [e._id.toString(), e]));

  const serializeBacklogIssue = (i: (typeof issues)[number]) => {
    const epic = i.epicId ? epicMap.get(i.epicId.toString()) : undefined;
    return {
      id: i._id.toString(),
      key: i.key,
      issueNumber: i.issueNumber,
      type: i.type,
      title: i.title,
      statusId: i.statusId,
      statusName: i.statusName,
      statusCategory: i.statusCategory,
      priority: i.priority,
      rank: i.rank,
      storyPoints: i.storyPoints ?? null,
      dueDate: i.dueDate ? i.dueDate.toISOString() : null,
      sprintId: i.sprintId ? i.sprintId.toString() : null,
      epicId: i.epicId ? i.epicId.toString() : null,
      epicKey: epic?.key ?? null,
      epicTitle: epic?.title ?? null,
      epicColor: epic?.epicColor ?? null,
      assignee: i.assigneeId ? userMap.get(i.assigneeId.toString()) ?? null : null,
    };
  };

  const activeOrPlannedIds = new Set(sprints.map((s) => s._id.toString()));
  const sprintBuckets = sprints.map((s) => {
    const sid = s._id.toString();
    const sprintIssues = issues.filter((i) => i.sprintId?.toString() === sid);
    const totalPoints = sprintIssues.reduce((sum, item) => sum + (item.storyPoints ?? 0), 0);
    const completedPoints = sprintIssues
      .filter((item) => item.statusCategory === 'done')
      .reduce((sum, item) => sum + (item.storyPoints ?? 0), 0);

    return {
      id: sid,
      name: s.name,
      goal: s.goal ?? '',
      status: s.status,
      startDate: s.startDate ? s.startDate.toISOString() : null,
      endDate: s.endDate ? s.endDate.toISOString() : null,
      capacityPoints: s.capacityPoints ?? null,
      totalPoints,
      completedPoints,
      issues: sprintIssues.map(serializeBacklogIssue),
    };
  });

  const backlogIssues = issues
    .filter((i) => !i.sprintId || !activeOrPlannedIds.has(i.sprintId.toString()))
    .map(serializeBacklogIssue);

  return {
    sprints: sprintBuckets,
    backlogIssues,
    epics: epics.map((e) => ({
      id: e._id.toString(),
      key: e.key,
      title: e.title,
      statusName: e.statusName,
      statusCategory: e.statusCategory,
      epicColor: e.epicColor ?? '#7C3AED',
    })),
    completedSprintsCount: completedSprints.length,
    workflowStatuses: [...workflow.statuses].sort((a, b) => a.order - b.order),
  };
}

export async function createSprint(ctx: ProjectAccessContext, input: CreateSprintInput) {
  const created = await SprintModel.create({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    name: input.name,
    goal: input.goal ?? '',
    status: 'planned',
    startDate: input.startDate ?? null,
    endDate: input.endDate ?? null,
    capacityPoints: input.capacityPoints ?? null,
  });

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'sprint.created',
    entityType: 'sprint',
    entityId: created._id.toString(),
    newValue: { name: created.name },
  });

  return {
    id: created._id.toString(),
    name: created.name,
    goal: created.goal ?? '',
    status: created.status,
    startDate: created.startDate ? created.startDate.toISOString() : null,
    endDate: created.endDate ? created.endDate.toISOString() : null,
    capacityPoints: created.capacityPoints ?? null,
  };
}

export async function updateSprint(
  ctx: ProjectAccessContext,
  sprintId: string,
  input: UpdateSprintInput,
) {
  if (!Types.ObjectId.isValid(sprintId)) {
    throw new NotFoundError('Sprint not found');
  }
  const sprint = await SprintModel.findOne({
    _id: new Types.ObjectId(sprintId),
    projectId: ctx.project._id,
  });
  if (!sprint) {
    throw new NotFoundError('Sprint not found');
  }
  if (sprint.status === 'completed') {
    throw new ValidationError('Completed sprints cannot be edited');
  }

  const nextStart = input.startDate !== undefined ? input.startDate : sprint.startDate ?? null;
  const nextEnd = input.endDate !== undefined ? input.endDate : sprint.endDate ?? null;
  if (nextStart && nextEnd && nextStart.getTime() > nextEnd.getTime()) {
    throw new ValidationError('Sprint end date must be on or after start date');
  }

  if (input.name !== undefined) sprint.name = input.name;
  if (input.goal !== undefined) sprint.goal = input.goal;
  if (input.startDate !== undefined) sprint.startDate = input.startDate;
  if (input.endDate !== undefined) sprint.endDate = input.endDate;
  if (input.capacityPoints !== undefined) sprint.capacityPoints = input.capacityPoints;

  await sprint.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'sprint.updated',
    entityType: 'sprint',
    entityId: sprint._id.toString(),
    newValue: { name: sprint.name },
  });

  return {
    id: sprint._id.toString(),
    name: sprint.name,
    goal: sprint.goal ?? '',
    status: sprint.status,
    startDate: sprint.startDate ? sprint.startDate.toISOString() : null,
    endDate: sprint.endDate ? sprint.endDate.toISOString() : null,
    capacityPoints: sprint.capacityPoints ?? null,
  };
}

export async function deleteSprint(ctx: ProjectAccessContext, sprintId: string) {
  if (!Types.ObjectId.isValid(sprintId)) {
    throw new NotFoundError('Sprint not found');
  }
  const sprint = await SprintModel.findOne({
    _id: new Types.ObjectId(sprintId),
    projectId: ctx.project._id,
  });
  if (!sprint) {
    throw new NotFoundError('Sprint not found');
  }
  if (sprint.status === 'active') {
    throw new ValidationError('Complete or stop an active sprint before deleting it');
  }

  await withTransaction(async (session) => {
    await Promise.all([
      IssueModel.updateMany(
        { projectId: ctx.project._id, sprintId: sprint._id },
        { $set: { sprintId: null } },
        { session },
      ),
      SprintModel.deleteOne({ _id: sprint._id }, { session }),
      recordAuditLog({
        organizationId: ctx.organization._id,
        workspaceId: ctx.workspace._id,
        projectId: ctx.project._id,
        actorId: ctx.userId,
        action: 'sprint.deleted',
        entityType: 'sprint',
        entityId: sprint._id.toString(),
        previousValue: { name: sprint.name },
        session,
      }),
    ]);
  });

  return { deleted: true };
}

export async function startSprint(
  ctx: ProjectAccessContext,
  sprintId: string,
  input: StartSprintInput,
) {
  if (!Types.ObjectId.isValid(sprintId)) {
    throw new NotFoundError('Sprint not found');
  }

  const sprint = await SprintModel.findOne({
    _id: new Types.ObjectId(sprintId),
    projectId: ctx.project._id,
  });
  if (!sprint) {
    throw new NotFoundError('Sprint not found');
  }
  if (sprint.status !== 'planned') {
    throw new ValidationError('Only planned sprints can be started');
  }

  const existingActive = await SprintModel.exists({
    projectId: ctx.project._id,
    status: 'active',
    _id: { $ne: sprint._id },
  });
  if (existingActive) {
    throw new ConflictError('Another sprint is already active in this project');
  }

  sprint.status = 'active';
  sprint.startDate = input.startDate;
  sprint.endDate = input.endDate;
  if (input.goal !== undefined) sprint.goal = input.goal;
  if (input.capacityPoints !== undefined) sprint.capacityPoints = input.capacityPoints;

  await sprint.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'sprint.started',
    entityType: 'sprint',
    entityId: sprint._id.toString(),
    newValue: { name: sprint.name, startDate: sprint.startDate, endDate: sprint.endDate },
  });

  return {
    id: sprint._id.toString(),
    name: sprint.name,
    status: sprint.status,
    startDate: sprint.startDate.toISOString(),
    endDate: sprint.endDate.toISOString(),
  };
}

export async function completeSprint(
  ctx: ProjectAccessContext,
  sprintId: string,
  input: CompleteSprintInput,
) {
  if (!Types.ObjectId.isValid(sprintId)) {
    throw new NotFoundError('Sprint not found');
  }

  const sprint = await SprintModel.findOne({
    _id: new Types.ObjectId(sprintId),
    projectId: ctx.project._id,
  });
  if (!sprint) {
    throw new NotFoundError('Sprint not found');
  }
  if (sprint.status !== 'active') {
    throw new ValidationError('Only active sprints can be completed');
  }

  let destinationSprintId: Types.ObjectId | null = null;
  if (input.incompleteIssuesAction === 'next_sprint' && input.targetSprintId) {
    const target = await SprintModel.findOne({
      _id: new Types.ObjectId(input.targetSprintId),
      projectId: ctx.project._id,
      status: 'planned',
    }).lean();
    if (!target) {
      throw new ValidationError('Selected destination sprint must be a planned sprint in this project');
    }
    destinationSprintId = target._id;
  }

  const incompleteIssues = await IssueModel.find({
    projectId: ctx.project._id,
    sprintId: sprint._id,
    statusCategory: { $ne: 'done' },
  })
    .select('_id')
    .lean();

  await withTransaction(async (session) => {
    sprint.status = 'completed';
    sprint.completedAt = new Date();
    await sprint.save({ session });

    if (incompleteIssues.length > 0) {
      await IssueModel.updateMany(
        { _id: { $in: incompleteIssues.map((i) => i._id) } },
        { $set: { sprintId: destinationSprintId } },
        { session },
      );
      for (const incomplete of incompleteIssues) {
        await recordIssueActivity({
          organizationId: ctx.organization._id,
          workspaceId: ctx.workspace._id,
          projectId: ctx.project._id,
          issueId: incomplete._id,
          actorId: ctx.userId,
          action: 'issue.updated',
          field: 'sprint',
          fromValue: sprint._id.toString(),
          toValue: destinationSprintId ? destinationSprintId.toString() : null,
          session,
        });
      }
    }

    await recordAuditLog({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      actorId: ctx.userId,
      action: 'sprint.completed',
      entityType: 'sprint',
      entityId: sprint._id.toString(),
      newValue: {
        movedIncompleteCount: incompleteIssues.length,
        destination: destinationSprintId ? destinationSprintId.toString() : 'backlog',
      },
      session,
    });
  });

  return {
    completed: true,
    movedIncompleteCount: incompleteIssues.length,
  };
}
