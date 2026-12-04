'use client';

import {
  closestCorners,
  DndContext,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
} from '@dnd-kit/sortable';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { BoardSettingsDialog } from '@/components/features/boards/BoardSettingsDialog';
import { BoardToolbar } from '@/components/features/boards/BoardToolbar';
import { CompleteSprintDialog } from '@/components/features/boards/CompleteSprintDialog';
import { CreateBoardDialog } from '@/components/features/boards/CreateBoardDialog';
import {
  AddStageColumnPanel,
  DroppableBoardColumn,
} from '@/components/features/boards/DroppableBoardColumn';
import { BoardCardContent } from '@/components/features/boards/SortableBoardCard';
import { WorkflowStagesDialog } from '@/components/features/boards/WorkflowStagesDialog';
import { CreateIssueDialog } from '@/components/features/issues/CreateIssueDialog';
import { IssueDetailDrawer } from '@/components/features/issues/IssueDetailDrawer';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import type { IssuePriority } from '@/lib/config/constants';
import type { Permission } from '@/lib/config/permissions';
import { SMOOTH_DROP_ANIMATION, useDndSensors } from '@/lib/hooks/useDndSensors';
import { useProjectFilters } from '@/lib/hooks/useProjectFilters';
import { useToast } from '@/lib/hooks/useToast';
import { getDragNeighborIds } from '@/lib/utils/fractionalRank';
import {
  useGetBoardViewQuery,
  useGetWorkspaceMembersQuery,
  useMoveBoardIssueMutation,
  useUpdateBoardMutation,
  useUpdateIssueMutation,
  type BoardColumnDto,
  type BoardIssueDto,
} from '@/store/api';

interface BoardViewProps {
  workspaceSlug: string;
  projectId: string;
  projectKey: string;
  permissions: Permission[];
}

function getSwimlaneKey(issue: BoardIssueDto, groupBy: string): string {
  if (groupBy === 'assignee') return issue.assignee?.id ?? 'unassigned';
  if (groupBy === 'priority') return issue.priority;
  if (groupBy === 'epic') return issue.epicId ?? 'no_epic';
  return 'all';
}

export function BoardView({
  workspaceSlug,
  projectId,
  projectKey,
  permissions,
}: BoardViewProps) {
  const [selectedBoardId, setSelectedBoardId] = useState<string | undefined>(undefined);
  const [selectedSprintId, setSelectedSprintId] = useState<string | undefined>(undefined);
  const [createIssueOpen, setCreateIssueOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [stagesOpen, setStagesOpen] = useState(false);
  const [createBoardOpen, setCreateBoardOpen] = useState(false);
  const [completeSprintOpen, setCompleteSprintOpen] = useState(false);
  const [drawerIssueKey, setDrawerIssueKey] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const toast = useToast();
  const sensors = useDndSensors(8, true);
  const { filters, hasActiveFilters, updateFilters, clearFilters, filterIssues } =
    useProjectFilters(projectKey);

  const { data, isLoading, error } = useGetBoardViewQuery({
    workspaceId: workspaceSlug,
    projectId,
    boardId: selectedBoardId,
    sprintId: selectedSprintId,
  });
  const { data: membersData } = useGetWorkspaceMembersQuery({
    workspaceId: workspaceSlug,
    limit: 100,
  });
  const [moveBoardIssue] = useMoveBoardIssueMutation();
  const [updateIssue] = useUpdateIssueMutation();
  const [updateBoard] = useUpdateBoardMutation();

  const canManageBoards = permissions.includes('boards:manage');
  const canManageWorkflow = permissions.includes('workflows:manage');
  const canManageSprints = permissions.includes('sprints:manage');
  const canTransition = permissions.includes('issues:transition');
  const canCreateIssue = permissions.includes('issues:create');

  const visibleIssues = useMemo(() => {
    if (!data) return [];
    return filterIssues(data.issues, data.board.preferences.showSubtasks);
  }, [data, filterIssues]);

  const swimlanes = useMemo(() => {
    if (!data) return [];
    const groupBy = data.board.preferences.groupBy;
    if (groupBy === 'none') {
      return [{ id: 'all', label: '', issues: visibleIssues }];
    }
    const groups = new Map<string, { label: string; issues: BoardIssueDto[] }>();
    for (const issue of visibleIssues) {
      const gId = getSwimlaneKey(issue, groupBy);
      let gLabel = 'Unassigned';
      if (groupBy === 'assignee') gLabel = issue.assignee?.name ?? 'Unassigned';
      else if (groupBy === 'priority') gLabel = `Priority: ${issue.priority.toUpperCase()}`;
      else if (groupBy === 'epic') {
        gLabel = issue.epicKey ? `${issue.epicKey} · ${issue.epicTitle ?? ''}` : 'No Epic';
      }
      const bucket = groups.get(gId) ?? { label: gLabel, issues: [] };
      bucket.issues.push(issue);
      groups.set(gId, bucket);
    }
    const list: Array<{ id: string; label: string; issues: BoardIssueDto[] }> = [];
    groups.forEach((val, key) => list.push({ id: key, ...val }));
    return list.length > 0 ? list : [{ id: 'empty', label: 'No matching issues', issues: [] }];
  }, [data, visibleIssues]);

  const activeDragIssue = useMemo(
    () =>
      data && activeDragId && !activeDragId.startsWith('col-drag:')
        ? data.issues.find((i) => i.id === activeDragId) ?? null
        : null,
    [activeDragId, data],
  );

  const plannedSprints = useMemo(
    () => (data ? data.sprints.filter((s) => s.status === 'planned') : []),
    [data],
  );

  const handleQuickStatusChange = useCallback(
    async (issueId: string, targetStatusId: string) => {
      setFeedbackError(null);
      try {
        const moved = await moveBoardIssue({
          workspaceId: workspaceSlug,
          projectId,
          issueId,
          targetStatusId,
        }).unwrap();
        toast.success(`${moved.key} moved to ${moved.statusName}`);
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to change issue status');
        setFeedbackError(msg);
        toast.error(msg);
      }
    },
    [moveBoardIssue, projectId, toast, workspaceSlug],
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  }, []);

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      setActiveDragId(null);
      if (!data) return;
      const { active, over } = event;
      if (!over) return;

      const draggedId = String(active.id);
      const overId = String(over.id);
      if (draggedId === overId) return;

      const findColumnByStatus = (statusId: string) =>
        data.board.columns.find((c) => c.statusIds.includes(statusId));

      if (draggedId.startsWith('col-drag:')) {
        const sourceColId = draggedId.replace('col-drag:', '');
        let targetColId = '';
        if (overId.startsWith('col-drag:')) targetColId = overId.replace('col-drag:', '');
        else if (overId.startsWith('col:')) targetColId = overId.split(':')[1] ?? '';
        else {
          const overIssue = data.issues.find((i) => i.id === overId);
          targetColId = overIssue ? findColumnByStatus(overIssue.statusId)?.id ?? '' : '';
        }
        if (!targetColId || targetColId === sourceColId) return;
        const oldIdx = data.board.columns.findIndex((c) => c.id === sourceColId);
        const newIdx = data.board.columns.findIndex((c) => c.id === targetColId);
        if (oldIdx < 0 || newIdx < 0) return;

        const reorderedCols = arrayMove(data.board.columns, oldIdx, newIdx).map((c, idx) => ({
          id: c.id,
          name: c.name,
          statusIds: c.statusIds,
          wipLimit: c.wipLimit,
          order: idx,
        }));
        try {
          await updateBoard({
            workspaceId: workspaceSlug,
            projectId,
            boardId: data.board.id,
            columns: reorderedCols,
          }).unwrap();
          toast.success('Column order saved');
        } catch (err) {
          const msg = getApiErrorMessage(err, 'Failed to reorder columns');
          setFeedbackError(msg);
          toast.error(msg);
        }
        return;
      }

      const draggedIssue = data.issues.find((i) => i.id === draggedId);
      if (!draggedIssue) return;

      const groupBy = data.board.preferences.groupBy;
      let targetColumn: BoardColumnDto | undefined;
      let targetLaneId: string | null = null;
      let beforeIssueId: string | null = null;
      let afterIssueId: string | null = null;

      if (overId.startsWith('col:')) {
        const parts = overId.split(':');
        targetColumn = data.board.columns.find((c) => c.id === parts[1]);
        targetLaneId = parts[3] ?? null;
        if (targetColumn) {
          const colIssues = data.issues.filter(
            (i) =>
              targetColumn!.statusIds.includes(i.statusId) &&
              (groupBy === 'none' || !targetLaneId || getSwimlaneKey(i, groupBy) === targetLaneId),
          );
          const last = colIssues[colIssues.length - 1];
          if (last && last.id !== draggedId) beforeIssueId = last.id;
        }
      } else if (overId.startsWith('col-drag:')) {
        targetColumn = data.board.columns.find((c) => c.id === overId.replace('col-drag:', ''));
      } else {
        const overIssue = data.issues.find((i) => i.id === overId);
        if (!overIssue) return;
        targetColumn = findColumnByStatus(overIssue.statusId);
        targetLaneId = getSwimlaneKey(overIssue, groupBy);
        if (targetColumn) {
          const colIssues = data.issues.filter((i) => targetColumn!.statusIds.includes(i.statusId));
          const neighbors = getDragNeighborIds(colIssues, draggedId, overIssue.id);
          beforeIssueId = neighbors.beforeIssueId;
          afterIssueId = neighbors.afterIssueId;
        }
      }

      if (!targetColumn) return;
      const targetStatusId = targetColumn.statusIds.includes(draggedIssue.statusId)
        ? draggedIssue.statusId
        : targetColumn.statusIds[0];

      setFeedbackError(null);
      try {
        const moved = await moveBoardIssue({
          workspaceId: workspaceSlug,
          projectId,
          issueId: draggedId,
          targetStatusId,
          beforeIssueId,
          afterIssueId,
        }).unwrap();

        const currentLaneId = getSwimlaneKey(draggedIssue, groupBy);
        if (groupBy !== 'none' && targetLaneId && targetLaneId !== currentLaneId) {
          if (groupBy === 'assignee') {
            await updateIssue({
              workspaceId: workspaceSlug,
              projectId,
              issueId: draggedId,
              assigneeId: targetLaneId === 'unassigned' ? null : targetLaneId,
            }).unwrap();
          } else if (groupBy === 'priority') {
            await updateIssue({
              workspaceId: workspaceSlug,
              projectId,
              issueId: draggedId,
              priority: targetLaneId as IssuePriority,
            }).unwrap();
          } else if (groupBy === 'epic') {
            await updateIssue({
              workspaceId: workspaceSlug,
              projectId,
              issueId: draggedId,
              epicId: targetLaneId === 'no_epic' ? null : targetLaneId,
            }).unwrap();
          }
        }
        if (draggedIssue.statusId !== moved.statusId) {
          toast.success(`${moved.key} moved to ${moved.statusName}`);
        }
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to move issue');
        setFeedbackError(msg);
        toast.error(msg);
      }
    },
    [data, moveBoardIssue, projectId, toast, updateBoard, updateIssue, workspaceSlug],
  );

  if (isLoading) {
    return (
      <Typography variant="body2" color="text.secondary">
        Loading project board...
      </Typography>
    );
  }

  if (error || !data) {
    return (
      <Alert severity="error">
        {getApiErrorMessage(error, 'Failed to load board configuration')}
      </Alert>
    );
  }

  const groupBy = data.board.preferences.groupBy;

  return (
    <Stack spacing={2.5}>
      {feedbackError && (
        <Alert severity="error" onClose={() => setFeedbackError(null)}>
          {feedbackError}
        </Alert>
      )}

      <BoardToolbar
        workspaceSlug={workspaceSlug}
        projectKey={projectKey}
        data={data}
        selectedSprintId={selectedSprintId}
        onSelectBoard={setSelectedBoardId}
        onSelectSprint={setSelectedSprintId}
        canManageWorkflow={canManageWorkflow}
        canManageBoards={canManageBoards}
        canCreateIssue={canCreateIssue}
        onOpenStages={() => setStagesOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCreateBoard={() => setCreateBoardOpen(true)}
        onOpenCreateIssue={() => setCreateIssueOpen(true)}
        filters={filters}
        hasActiveFilters={hasActiveFilters}
        onUpdateFilters={updateFilters}
        onClearFilters={clearFilters}
        members={membersData?.items ?? []}
      />

      {data.board.type === 'scrum' && data.activeSprint && (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 2, sm: 2.5 },
            borderRadius: '20px',
            borderColor: 'primary.main',
            bgcolor: 'background.paper',
            boxShadow: '0 8px 24px -8px rgba(0, 113, 227, 0.14)',
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
          >
            <Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip size="small" color="primary" label="ACTIVE SPRINT" />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {data.activeSprint.name}
                </Typography>
              </Stack>
              {data.activeSprint.goal && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  Goal: {data.activeSprint.goal}
                </Typography>
              )}
            </Box>
            {canManageSprints && (
              <Button
                variant="contained"
                size="small"
                startIcon={<CheckCircleOutlined />}
                onClick={() => setCompleteSprintOpen(true)}
              >
                Complete Sprint
              </Button>
            )}
          </Stack>
        </Paper>
      )}

      {data.board.type === 'scrum' && !data.selectedSprintId && (
        <Alert
          severity="info"
          action={
            <Button
              component={Link}
              href={`/${workspaceSlug}/projects/${projectKey}/backlog`}
              color="inherit"
              size="small"
            >
              Go to Backlog
            </Button>
          }
        >
          No active sprint running on this Scrum board. Plan and start a sprint from the Backlog view.
        </Alert>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <Stack spacing={3}>
          {swimlanes.map((lane) => {
            const enableColDrag = canManageBoards && groupBy === 'none';
            return (
              <Box key={lane.id}>
                {lane.label && (
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.25 }}>
                    {lane.label} ({lane.issues.length})
                  </Typography>
                )}
                <SortableContext
                  items={enableColDrag ? data.board.columns.map((c) => `col-drag:${c.id}`) : []}
                  strategy={horizontalListSortingStrategy}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      gap: { xs: 1.5, sm: 2 },
                      overflowX: 'auto',
                      pb: 1.5,
                      scrollSnapType: { xs: 'x proximity', sm: 'none' },
                      WebkitOverflowScrolling: 'touch',
                    }}
                  >
                    {data.board.columns.map((col) => (
                      <DroppableBoardColumn
                        key={`${lane.id}-${col.id}`}
                        column={col}
                        issues={lane.issues.filter((i) => col.statusIds.includes(i.statusId))}
                        swimlaneId={lane.id}
                        enableColumnDrag={enableColDrag}
                        showStoryPoints={data.board.preferences.showStoryPoints}
                        workflowStatuses={data.workflowStatuses}
                        canMove={canTransition}
                        onSelectIssue={setDrawerIssueKey}
                        onQuickStatusChange={handleQuickStatusChange}
                      />
                    ))}
                    {canManageWorkflow && lane.id === swimlanes[0]?.id && (
                      <AddStageColumnPanel
                        workspaceId={workspaceSlug}
                        projectId={projectId}
                        onError={setFeedbackError}
                      />
                    )}
                  </Box>
                </SortableContext>
              </Box>
            );
          })}
        </Stack>

        <DragOverlay dropAnimation={SMOOTH_DROP_ANIMATION}>
          {activeDragIssue ? (
            <Box sx={{ width: { xs: 272, sm: 290 } }}>
              <BoardCardContent
                issue={activeDragIssue}
                showStoryPoints={data.board.preferences.showStoryPoints}
                workflowStatuses={data.workflowStatuses}
                canMove={false}
                onSelectIssue={() => undefined}
                onQuickStatusChange={() => undefined}
              />
            </Box>
          ) : null}
        </DragOverlay>
      </DndContext>

      <CreateIssueDialog
        open={createIssueOpen}
        onClose={() => setCreateIssueOpen(false)}
        workspaceId={workspaceSlug}
        projectId={projectId}
        workflowStatuses={data.workflowStatuses}
        defaultSprintId={data.board.type === 'scrum' ? data.selectedSprintId : null}
        onCreated={setDrawerIssueKey}
      />

      {settingsOpen && (
        <BoardSettingsDialog
          key={data.board.id}
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          workspaceId={workspaceSlug}
          projectId={projectId}
          board={data.board}
          workflowStatuses={data.workflowStatuses}
          canDeleteBoard={data.boards.length > 1}
          onBoardDeleted={() => setSelectedBoardId(undefined)}
        />
      )}

      {stagesOpen && (
        <WorkflowStagesDialog
          key={data.workflowStatuses.map((s) => `${s.id}:${s.name}:${s.order}`).join('|')}
          open={stagesOpen}
          onClose={() => setStagesOpen(false)}
          workspaceId={workspaceSlug}
          projectId={projectId}
          workflowName={`${projectKey} Workflow`}
          initialStatuses={data.workflowStatuses}
        />
      )}

      <CreateBoardDialog
        open={createBoardOpen}
        onClose={() => setCreateBoardOpen(false)}
        workspaceId={workspaceSlug}
        projectId={projectId}
        onCreated={setSelectedBoardId}
        onError={setFeedbackError}
      />

      {data.activeSprint && completeSprintOpen && (
        <CompleteSprintDialog
          open={completeSprintOpen}
          onClose={() => setCompleteSprintOpen(false)}
          workspaceId={workspaceSlug}
          projectId={projectId}
          sprint={data.activeSprint}
          plannedSprints={plannedSprints}
          onError={setFeedbackError}
        />
      )}

      <IssueDetailDrawer
        open={Boolean(drawerIssueKey)}
        onClose={() => setDrawerIssueKey(null)}
        workspaceId={workspaceSlug}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        projectKey={projectKey}
        issueIdOrKey={drawerIssueKey}
        permissions={permissions}
        onSelectIssueKey={setDrawerIssueKey}
      />
    </Stack>
  );
}
