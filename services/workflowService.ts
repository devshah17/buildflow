import { ConflictError, ValidationError } from '@/lib/api/errors';
import type { ProjectAccessContext } from '@/lib/auth/rbac';
import { withTransaction } from '@/lib/db/mongoose';
import {
  buildUniqueStageId,
  type AddWorkflowStageInput,
  type UpdateWorkflowInput,
} from '@/lib/validation/workflow';
import { BoardModel } from '@/models/Board';
import { IssueModel } from '@/models/Issue';
import type { WorkflowStatusDef } from '@/models/Workflow';
import { recordAuditLog } from '@/services/auditService';
import { getProjectWorkflow } from '@/services/issueHelpers';

export async function getProjectWorkflowDetails(ctx: ProjectAccessContext) {
  const workflow = await getProjectWorkflow(ctx.project);
  return {
    id: workflow._id.toString(),
    name: workflow.name,
    isDefault: workflow.isDefault,
    statuses: [...workflow.statuses].sort((a, b) => a.order - b.order),
  };
}

export async function addWorkflowStage(
  ctx: ProjectAccessContext,
  input: AddWorkflowStageInput,
) {
  const workflow = await getProjectWorkflow(ctx.project);
  const existingName = workflow.statuses.some(
    (s) => s.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
  );
  if (existingName) {
    throw new ConflictError(`Stage "${input.name}" already exists in this workflow`);
  }

  const existingIds = new Set(workflow.statuses.map((s) => s.id));
  const stageId = buildUniqueStageId(input.name, existingIds);
  const nextStage: WorkflowStatusDef = {
    id: stageId,
    name: input.name.trim(),
    category: input.category,
    color: input.color,
    order: workflow.statuses.length,
  };

  await withTransaction(async (session) => {
    workflow.statuses.push(nextStage);
    await workflow.save({ session });

    if (input.addBoardColumn !== false) {
      const boards = await BoardModel.find({ projectId: ctx.project._id }).session(session);
      for (const board of boards) {
        board.columns.push({
          id: `col-${stageId}`,
          name: nextStage.name,
          statusIds: [stageId],
          wipLimit: null,
          order: board.columns.length,
        });
        await board.save({ session });
      }
    }

    await recordAuditLog({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      actorId: ctx.userId,
      action: 'workflow.stage_added',
      entityType: 'workflow',
      entityId: workflow._id.toString(),
      newValue: nextStage,
      session,
    });
  });

  return {
    id: workflow._id.toString(),
    name: workflow.name,
    stage: nextStage,
    statuses: [...workflow.statuses].sort((a, b) => a.order - b.order),
  };
}

export async function updateProjectWorkflow(
  ctx: ProjectAccessContext,
  input: UpdateWorkflowInput,
) {
  const workflow = await getProjectWorkflow(ctx.project);
  const previousStatuses = [...workflow.statuses];
  const previousById = new Map(previousStatuses.map((s) => [s.id, s]));

  const usedIds = new Set(
    input.statuses.map((s) => s.id).filter((id): id is string => Boolean(id)),
  );
  const nextStatuses: WorkflowStatusDef[] = input.statuses.map((s, idx) => ({
    id: s.id ?? buildUniqueStageId(s.name, usedIds),
    name: s.name.trim(),
    category: s.category,
    color: s.color,
    order: idx,
  }));

  const nextIdSet = new Set(nextStatuses.map((s) => s.id));
  const addedStatuses = nextStatuses.filter((s) => !previousById.has(s.id));
  const removedStatuses = previousStatuses.filter((s) => !nextIdSet.has(s.id));

  let fallbackStatus: WorkflowStatusDef | undefined;
  if (removedStatuses.length > 0) {
    if (input.fallbackStatusId) {
      fallbackStatus = nextStatuses.find((s) => s.id === input.fallbackStatusId);
      if (!fallbackStatus) {
        throw new ValidationError('Fallback stage must exist in the updated workflow');
      }
    } else {
      fallbackStatus = nextStatuses[0];
    }
  }

  await withTransaction(async (session) => {
    if (input.name !== undefined) {
      workflow.name = input.name.trim();
    }
    workflow.statuses = nextStatuses;
    await workflow.save({ session });

    // Sync renamed or recategorized statuses onto existing issues
    for (const nextSt of nextStatuses) {
      const prevSt = previousById.get(nextSt.id);
      if (!prevSt) continue;
      if (prevSt.name !== nextSt.name || prevSt.category !== nextSt.category) {
        const updatePayload: Record<string, unknown> = {
          statusName: nextSt.name,
          statusCategory: nextSt.category,
        };
        if (prevSt.category !== 'done' && nextSt.category === 'done') {
          updatePayload.resolvedAt = new Date();
        } else if (prevSt.category === 'done' && nextSt.category !== 'done') {
          updatePayload.resolvedAt = null;
        }
        await IssueModel.updateMany(
          { projectId: ctx.project._id, statusId: nextSt.id },
          { $set: updatePayload },
          { session },
        );
      }
    }

    // Reassign issues whose previous status was deleted
    if (removedStatuses.length > 0 && fallbackStatus) {
      const removedIds = removedStatuses.map((s) => s.id);
      await IssueModel.updateMany(
        { projectId: ctx.project._id, statusId: { $in: removedIds } },
        {
          $set: {
            statusId: fallbackStatus.id,
            statusName: fallbackStatus.name,
            statusCategory: fallbackStatus.category,
            resolvedAt: fallbackStatus.category === 'done' ? new Date() : null,
          },
        },
        { session },
      );
    }

    // Keep project boards synchronized with added, renamed, and removed stages
    if (input.syncBoards !== false) {
      const boards = await BoardModel.find({ projectId: ctx.project._id }).session(session);
      for (const board of boards) {
        const updatedCols = board.columns
          .map((col) => {
            const filteredStatusIds = col.statusIds.filter((id) => nextIdSet.has(id));
            let nextColName = col.name;
            if (filteredStatusIds.length === 1) {
              const onlyId = filteredStatusIds[0]!;
              const prevSt = previousById.get(onlyId);
              const nextSt = nextStatuses.find((s) => s.id === onlyId);
              if (prevSt && nextSt && col.name === prevSt.name) {
                nextColName = nextSt.name;
              }
            }
            return {
              id: col.id,
              name: nextColName,
              statusIds: filteredStatusIds,
              wipLimit: col.wipLimit ?? null,
              order: col.order,
            };
          })
          .filter((col) => col.statusIds.length > 0);

        // Append columns for newly created stages if not yet mapped to any column on the board
        const mappedIds = new Set(updatedCols.flatMap((c) => c.statusIds));
        for (const added of addedStatuses) {
          if (!mappedIds.has(added.id)) {
            updatedCols.push({
              id: `col-${added.id}`,
              name: added.name,
              statusIds: [added.id],
              wipLimit: null,
              order: updatedCols.length,
            });
          }
        }

        if (updatedCols.length === 0 && nextStatuses[0]) {
          updatedCols.push({
            id: `col-${nextStatuses[0].id}`,
            name: nextStatuses[0].name,
            statusIds: [nextStatuses[0].id],
            wipLimit: null,
            order: 0,
          });
        }

        board.columns = updatedCols.map((c, idx) => ({ ...c, order: idx }));
        await board.save({ session });
      }
    }

    await recordAuditLog({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      actorId: ctx.userId,
      action: 'workflow.updated',
      entityType: 'workflow',
      entityId: workflow._id.toString(),
      previousValue: previousStatuses.map((s) => s.name),
      newValue: nextStatuses.map((s) => s.name),
      session,
    });
  });

  return {
    id: workflow._id.toString(),
    name: workflow.name,
    statuses: nextStatuses,
  };
}
