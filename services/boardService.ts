import { Types } from 'mongoose';
import { ForbiddenError, NotFoundError, ValidationError } from '@/lib/api/errors';
import type { ProjectAccessContext } from '@/lib/auth/rbac';
import { withTransaction } from '@/lib/db/mongoose';
import { computeNewRank } from '@/lib/utils/fractionalRank';
import type {
  CreateBoardInput,
  MoveBoardIssueInput,
  UpdateBoardInput,
} from '@/lib/validation/boardSprint';
import { BoardModel, type BoardColumnDef } from '@/models/Board';
import { IssueModel } from '@/models/Issue';
import { LabelModel } from '@/models/Label';
import { SprintModel } from '@/models/Sprint';
import { recordAuditLog } from '@/services/auditService';
import {
  getProjectWorkflow,
  loadUserSummaryMap,
  recordIssueActivity,
  resolveProjectIssue,
  resolveWorkflowStatus,
} from '@/services/issueHelpers';

function validateColumnsAgainstWorkflow(
  columns: BoardColumnDef[],
  workflowStatusIds: Set<string>,
) {
  for (const col of columns) {
    for (const statusId of col.statusIds) {
      if (!workflowStatusIds.has(statusId)) {
        throw new ValidationError(`Column "${col.name}" references unknown workflow status "${statusId}"`);
      }
    }
  }
}

export async function listProjectBoards(ctx: ProjectAccessContext) {
  const boards = await BoardModel.find({ projectId: ctx.project._id })
    .sort({ createdAt: 1 })
    .lean();

  return boards.map((b) => ({
    id: b._id.toString(),
    name: b.name,
    type: b.type,
    columns: [...b.columns].sort((a, bCol) => a.order - bCol.order),
    preferences: b.preferences,
    createdAt: b.createdAt.toISOString(),
  }));
}

export async function getBoardWorkspaceView(
  ctx: ProjectAccessContext,
  boardId?: string,
  requestedSprintId?: string,
) {
  const [boards, workflow, sprints, labels] = await Promise.all([
    BoardModel.find({ projectId: ctx.project._id }).sort({ createdAt: 1 }).lean(),
    getProjectWorkflow(ctx.project),
    SprintModel.find({
      projectId: ctx.project._id,
      status: { $in: ['active', 'planned'] },
    })
      .sort({ status: 1, startDate: 1, createdAt: 1 })
      .lean(),
    LabelModel.find({
      workspaceId: ctx.workspace._id,
      $or: [{ projectId: ctx.project._id }, { projectId: null }],
    })
      .sort({ name: 1 })
      .lean(),
  ]);

  if (boards.length === 0) {
    throw new NotFoundError('No boards configured for this project');
  }

  const activeBoard =
    boardId && Types.ObjectId.isValid(boardId)
      ? boards.find((b) => b._id.toString() === boardId) ?? boards[0]!
      : boards[0]!;

  const activeSprint = sprints.find((s) => s.status === 'active') ?? null;
  let selectedSprintId: string | null = null;

  if (activeBoard.type === 'scrum') {
    if (requestedSprintId && Types.ObjectId.isValid(requestedSprintId)) {
      const matchedSprint = sprints.find((s) => s._id.toString() === requestedSprintId);
      selectedSprintId = matchedSprint ? matchedSprint._id.toString() : null;
    } else if (activeSprint) {
      selectedSprintId = activeSprint._id.toString();
    }
  }

  const completedSprints = await SprintModel.find({
    projectId: ctx.project._id,
    status: 'completed',
  })
    .select('_id')
    .lean();
  const completedSprintIds = completedSprints.map((s) => s._id);

  const issueQuery =
    activeBoard.type === 'scrum'
      ? selectedSprintId
        ? { projectId: ctx.project._id, sprintId: new Types.ObjectId(selectedSprintId) }
        : null
      : completedSprintIds.length > 0
        ? { projectId: ctx.project._id, sprintId: { $nin: completedSprintIds } }
        : { projectId: ctx.project._id };

  const [issues, epics] = await Promise.all([
    issueQuery
      ? IssueModel.find(issueQuery).sort({ rank: 1, issueNumber: 1 }).lean()
      : Promise.resolve([]),
    IssueModel.find({ projectId: ctx.project._id, type: 'epic' })
      .sort({ issueNumber: 1 })
      .select('key title epicColor statusName')
      .lean(),
  ]);

  const userMap = await loadUserSummaryMap(
    issues.flatMap((i) => [i.assigneeId, i.reporterId]),
  );
  const epicMap = new Map(epics.map((e) => [e._id.toString(), e]));

  const serializedColumns = [...activeBoard.columns]
    .sort((a, b) => a.order - b.order)
    .map((col) => {
      const count = issues.filter((i) => col.statusIds.includes(i.statusId)).length;
      return {
        id: col.id,
        name: col.name,
        statusIds: col.statusIds,
        wipLimit: col.wipLimit ?? null,
        order: col.order,
        issueCount: count,
        wipExceeded: typeof col.wipLimit === 'number' && col.wipLimit > 0 ? count > col.wipLimit : false,
      };
    });

  return {
    board: {
      id: activeBoard._id.toString(),
      name: activeBoard.name,
      type: activeBoard.type,
      columns: serializedColumns,
      preferences: activeBoard.preferences,
    },
    boards: boards.map((b) => ({
      id: b._id.toString(),
      name: b.name,
      type: b.type,
    })),
    workflowStatuses: [...workflow.statuses].sort((a, b) => a.order - b.order),
    activeSprint: activeSprint
      ? {
          id: activeSprint._id.toString(),
          name: activeSprint.name,
          goal: activeSprint.goal ?? '',
          status: activeSprint.status,
          startDate: activeSprint.startDate ? activeSprint.startDate.toISOString() : null,
          endDate: activeSprint.endDate ? activeSprint.endDate.toISOString() : null,
          capacityPoints: activeSprint.capacityPoints ?? null,
        }
      : null,
    selectedSprintId,
    sprints: sprints.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      status: s.status,
    })),
    epics: epics.map((e) => ({
      id: e._id.toString(),
      key: e.key,
      title: e.title,
      epicColor: e.epicColor ?? '#7C3AED',
    })),
    labels: labels.map((l) => ({
      id: l._id.toString(),
      name: l.name,
      color: l.color,
    })),
    issues: issues.map((i) => {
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
        parentId: i.parentId ? i.parentId.toString() : null,
        epicId: i.epicId ? i.epicId.toString() : null,
        epicKey: epic?.key ?? null,
        epicTitle: epic?.title ?? null,
        epicColor: epic?.epicColor ?? i.epicColor ?? null,
        labelIds: (i.labelIds ?? []).map((id) => id.toString()),
        assignee: i.assigneeId ? userMap.get(i.assigneeId.toString()) ?? null : null,
      };
    }),
  };
}

export async function createBoard(ctx: ProjectAccessContext, input: CreateBoardInput) {
  const workflow = await getProjectWorkflow(ctx.project);
  const validStatusIds = new Set(workflow.statuses.map((s) => s.id));

  const columns: BoardColumnDef[] =
    input.columns ??
    [...workflow.statuses]
      .sort((a, b) => a.order - b.order)
      .map((s, idx) => ({
        id: `col-${s.id}`,
        name: s.name,
        statusIds: [s.id],
        wipLimit: null,
        order: idx,
      }));

  validateColumnsAgainstWorkflow(columns, validStatusIds);

  const created = await BoardModel.create({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    name: input.name,
    type: input.type,
    columns,
    preferences: input.preferences ?? {
      groupBy: 'none',
      showSubtasks: true,
      showStoryPoints: true,
    },
  });

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'board.created',
    entityType: 'board',
    entityId: created._id.toString(),
    newValue: { name: created.name, type: created.type },
  });

  return {
    id: created._id.toString(),
    name: created.name,
    type: created.type,
    columns: created.columns,
    preferences: created.preferences,
  };
}

export async function updateBoard(
  ctx: ProjectAccessContext,
  boardId: string,
  input: UpdateBoardInput,
) {
  if (!Types.ObjectId.isValid(boardId)) {
    throw new NotFoundError('Board not found');
  }
  const board = await BoardModel.findOne({
    _id: new Types.ObjectId(boardId),
    projectId: ctx.project._id,
  });
  if (!board) {
    throw new NotFoundError('Board not found');
  }

  if (input.columns) {
    const workflow = await getProjectWorkflow(ctx.project);
    const validStatusIds = new Set(workflow.statuses.map((s) => s.id));
    validateColumnsAgainstWorkflow(input.columns, validStatusIds);
    board.columns = input.columns;
  }
  if (input.name !== undefined) board.name = input.name;
  if (input.type !== undefined) board.type = input.type;
  if (input.preferences) {
    board.preferences = {
      groupBy: input.preferences.groupBy ?? board.preferences.groupBy,
      showSubtasks: input.preferences.showSubtasks ?? board.preferences.showSubtasks,
      showStoryPoints: input.preferences.showStoryPoints ?? board.preferences.showStoryPoints,
    };
  }

  await board.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'board.updated',
    entityType: 'board',
    entityId: board._id.toString(),
    newValue: { name: board.name, type: board.type },
  });

  return {
    id: board._id.toString(),
    name: board.name,
    type: board.type,
    columns: [...board.columns].sort((a, b) => a.order - b.order),
    preferences: board.preferences,
  };
}

export async function deleteBoard(ctx: ProjectAccessContext, boardId: string) {
  if (!Types.ObjectId.isValid(boardId)) {
    throw new NotFoundError('Board not found');
  }
  const count = await BoardModel.countDocuments({ projectId: ctx.project._id });
  if (count <= 1) {
    throw new ValidationError('Cannot delete the last remaining board in a project');
  }
  const deleted = await BoardModel.findOneAndDelete({
    _id: new Types.ObjectId(boardId),
    projectId: ctx.project._id,
  });
  if (!deleted) {
    throw new NotFoundError('Board not found');
  }

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    actorId: ctx.userId,
    action: 'board.deleted',
    entityType: 'board',
    entityId: deleted._id.toString(),
    previousValue: { name: deleted.name },
  });

  return { deleted: true };
}

export async function moveOrReorderIssueOnBoard(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  input: MoveBoardIssueInput,
) {
  if (
    !ctx.permissions.has('issues:edit') &&
    !ctx.permissions.has('issues:transition') &&
    !ctx.permissions.has('sprints:manage')
  ) {
    throw new ForbiddenError('Missing required permission to move or reorder issues');
  }
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  const activities: Array<{ action: string; field: string; fromValue: unknown; toValue: unknown }> = [];

  if (input.targetStatusId !== undefined && input.targetStatusId !== issue.statusId) {
    if (!ctx.permissions.has('issues:transition')) {
      throw new ForbiddenError('Missing required permission: issues:transition');
    }
    const workflow = await getProjectWorkflow(ctx.project);
    const nextStatus = resolveWorkflowStatus(workflow, input.targetStatusId);
    activities.push({
      action: 'issue.status_changed',
      field: 'status',
      fromValue: issue.statusName,
      toValue: nextStatus.name,
    });
    issue.statusId = nextStatus.id;
    issue.statusName = nextStatus.name;
    issue.statusCategory = nextStatus.category;
    issue.resolvedAt = nextStatus.category === 'done' ? new Date() : null;
  }

  if (input.targetSprintId !== undefined) {
    const prevSprintId = issue.sprintId ? issue.sprintId.toString() : null;
    const nextSprintId = input.targetSprintId ?? null;
    if (prevSprintId !== nextSprintId) {
      if (!ctx.permissions.has('sprints:manage') && !ctx.permissions.has('issues:edit')) {
        throw new ForbiddenError('Missing required permission to assign sprints');
      }
      if (nextSprintId) {
        const sprint = await SprintModel.findOne({
          _id: new Types.ObjectId(nextSprintId),
          projectId: ctx.project._id,
        }).lean();
        if (!sprint) {
          throw new NotFoundError('Target sprint not found in this project');
        }
        if (sprint.status === 'completed') {
          throw new ValidationError('Cannot move issues into a completed sprint');
        }
      }
      activities.push({
        action: 'issue.updated',
        field: 'sprint',
        fromValue: prevSprintId,
        toValue: nextSprintId,
      });
      issue.sprintId = nextSprintId ? new Types.ObjectId(nextSprintId) : null;
    }
  }

  if (typeof input.targetRank === 'number') {
    issue.rank = input.targetRank;
  } else if (input.beforeIssueId !== undefined || input.afterIssueId !== undefined) {
    const neighborIds = [input.beforeIssueId, input.afterIssueId].filter(
      (id): id is string => Boolean(id),
    );
    const neighbors =
      neighborIds.length > 0
        ? await IssueModel.find({
            _id: { $in: neighborIds.map((id) => new Types.ObjectId(id)) },
            projectId: ctx.project._id,
          })
            .select('rank')
            .lean()
        : [];
    const rankMap = new Map(neighbors.map((n) => [n._id.toString(), n.rank]));
    const beforeRank = input.beforeIssueId ? rankMap.get(input.beforeIssueId) ?? null : null;
    const afterRank = input.afterIssueId ? rankMap.get(input.afterIssueId) ?? null : null;
    issue.rank = computeNewRank(beforeRank, afterRank);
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

  return {
    id: issue._id.toString(),
    key: issue.key,
    statusId: issue.statusId,
    statusName: issue.statusName,
    statusCategory: issue.statusCategory,
    sprintId: issue.sprintId ? issue.sprintId.toString() : null,
    rank: issue.rank,
  };
}
