'use client';

import {
  closestCorners,
  DndContext,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import AddOutlined from '@mui/icons-material/AddOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import ViewKanbanOutlined from '@mui/icons-material/ViewKanbanOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { CompleteSprintDialog } from '@/components/features/boards/CompleteSprintDialog';
import {
  BacklogRowContent,
  DroppableSprintContainer,
  SortableBacklogRow,
  type BacklogIssueItem,
} from '@/components/features/boards/SortableBacklogRow';
import { SprintFormDialog, StartSprintDialog } from '@/components/features/boards/SprintDialogs';
import { CreateIssueDialog } from '@/components/features/issues/CreateIssueDialog';
import { IssueDetailDrawer } from '@/components/features/issues/IssueDetailDrawer';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import type { Permission } from '@/lib/config/permissions';
import { SMOOTH_DROP_ANIMATION, useDndSensors } from '@/lib/hooks/useDndSensors';
import { useProjectFilters } from '@/lib/hooks/useProjectFilters';
import { useToast } from '@/lib/hooks/useToast';
import { getDragNeighborIds } from '@/lib/utils/fractionalRank';
import {
  useDeleteSprintMutation,
  useGetProjectBacklogQuery,
  useMoveBoardIssueMutation,
  type BacklogSprintDto,
} from '@/store/api';

export function BacklogSprintView({
  workspaceSlug,
  projectId,
  projectKey,
  permissions,
}: {
  workspaceSlug: string;
  projectId: string;
  projectKey: string;
  permissions: Permission[];
}) {
  const { data, isLoading, error } = useGetProjectBacklogQuery({
    workspaceId: workspaceSlug,
    projectId,
  });

  const [deleteSprint] = useDeleteSprintMutation();
  const [moveBoardIssue] = useMoveBoardIssueMutation();

  const [drawerIssueKey, setDrawerIssueKey] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [createIssueSprintId, setCreateIssueSprintId] = useState<string | null | undefined>(
    undefined,
  );
  const [sprintModalState, setSprintModalState] = useState<{
    open: boolean;
    editing: BacklogSprintDto | null;
  }>({ open: false, editing: null });
  const [startTarget, setStartTarget] = useState<BacklogSprintDto | null>(null);
  const [completeTarget, setCompleteTarget] = useState<BacklogSprintDto | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const toast = useToast();
  const sensors = useDndSensors(8, true);
  const { filters, updateFilters } = useProjectFilters(projectKey);

  const canManageSprints = permissions.includes('sprints:manage');
  const canCreateIssue = permissions.includes('issues:create');

  const allIssues = useMemo(
    () => (data ? [...data.sprints.flatMap((s) => s.issues), ...data.backlogIssues] : []),
    [data],
  );
  const activeDragIssue = useMemo(
    () => (activeDragId ? allIssues.find((i) => i.id === activeDragId) ?? null : null),
    [activeDragId, allIssues],
  );
  const hasActiveSprint = useMemo(
    () => (data ? data.sprints.some((s) => s.status === 'active') : false),
    [data],
  );
  const filterByEpic = useCallback(
    (list: BacklogIssueItem[]) =>
      filters.epicFilter ? list.filter((i) => i.epicId === filters.epicFilter) : list,
    [filters.epicFilter],
  );

  const handleMoveSprint = useCallback(
    async (issueId: string, targetSprintId: string | null) => {
      if (!data) return;
      setFeedbackError(null);
      try {
        const moved = await moveBoardIssue({
          workspaceId: workspaceSlug,
          projectId,
          issueId,
          targetSprintId,
        }).unwrap();
        const targetName = targetSprintId
          ? data.sprints.find((s) => s.id === targetSprintId)?.name ?? 'sprint'
          : 'Backlog';
        toast.success(`${moved.key} moved to ${targetName}`);
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to update sprint assignment');
        setFeedbackError(msg);
        toast.error(msg);
      }
    },
    [data, moveBoardIssue, projectId, toast, workspaceSlug],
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

      const dragged = allIssues.find((i) => i.id === draggedId);
      if (!dragged) return;

      let targetSprintId: string | null = dragged.sprintId;
      let beforeIssueId: string | null = null;
      let afterIssueId: string | null = null;

      if (overId === 'container:backlog') {
        targetSprintId = null;
        const last = data.backlogIssues[data.backlogIssues.length - 1];
        if (last && last.id !== draggedId) beforeIssueId = last.id;
      } else if (overId.startsWith('container:sprint:')) {
        targetSprintId = overId.replace('container:sprint:', '');
        const sp = data.sprints.find((s) => s.id === targetSprintId);
        const last = sp?.issues[sp.issues.length - 1];
        if (last && last.id !== draggedId) beforeIssueId = last.id;
      } else {
        const targetIssue = allIssues.find((i) => i.id === overId);
        if (!targetIssue) return;
        targetSprintId = targetIssue.sprintId;
        const bucket = targetSprintId
          ? data.sprints.find((s) => s.id === targetSprintId)?.issues ?? []
          : data.backlogIssues;
        const neighbors = getDragNeighborIds(bucket, draggedId, targetIssue.id);
        beforeIssueId = neighbors.beforeIssueId;
        afterIssueId = neighbors.afterIssueId;
      }

      setFeedbackError(null);
      try {
        await moveBoardIssue({
          workspaceId: workspaceSlug,
          projectId,
          issueId: draggedId,
          targetSprintId,
          beforeIssueId,
          afterIssueId,
        }).unwrap();
        if (targetSprintId !== dragged.sprintId) {
          const destName = targetSprintId
            ? data.sprints.find((s) => s.id === targetSprintId)?.name ?? 'sprint'
            : 'Backlog';
          toast.success(`${dragged.key} moved to ${destName}`);
        }
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to reorder backlog issue');
        setFeedbackError(msg);
        toast.error(msg);
      }
    },
    [allIssues, data, moveBoardIssue, projectId, toast, workspaceSlug],
  );

  if (isLoading) {
    return (
      <Typography variant="body2" color="text.secondary">
        Loading sprints and backlog...
      </Typography>
    );
  }

  if (error || !data) {
    return <Alert severity="error">{getApiErrorMessage(error, 'Failed to load backlog')}</Alert>;
  }

  const visibleBacklog = filterByEpic(data.backlogIssues);

  return (
    <Stack spacing={2.5}>
      {feedbackError && (
        <Alert severity="error" onClose={() => setFeedbackError(null)}>
          {feedbackError}
        </Alert>
      )}

      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.75, sm: 2.25 },
          borderRadius: '20px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)',
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { md: 'center' } }}
        >
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip
              label="All Epics"
              color={!filters.epicFilter ? 'primary' : 'default'}
              variant={!filters.epicFilter ? 'filled' : 'outlined'}
              onClick={() => updateFilters({ epicFilter: '' })}
            />
            {data.epics.map((ep) => (
              <Chip
                key={ep.id}
                label={`${ep.key} · ${ep.title}`}
                color={filters.epicFilter === ep.id ? 'primary' : 'default'}
                variant={filters.epicFilter === ep.id ? 'filled' : 'outlined'}
                onClick={() =>
                  updateFilters({ epicFilter: filters.epicFilter === ep.id ? '' : ep.id })
                }
              />
            ))}
          </Stack>

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button
              component={Link}
              href={`/${workspaceSlug}/projects/${projectKey}/board`}
              variant="outlined"
              size="small"
              startIcon={<ViewKanbanOutlined />}
            >
              Board View
            </Button>
            {canManageSprints && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<AddOutlined />}
                onClick={() => setSprintModalState({ open: true, editing: null })}
              >
                Create Sprint
              </Button>
            )}
            {canCreateIssue && (
              <Button
                variant="contained"
                size="small"
                startIcon={<AddOutlined />}
                onClick={() => setCreateIssueSprintId(null)}
              >
                Create Issue
              </Button>
            )}
          </Stack>
        </Stack>
      </Paper>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <Stack spacing={2.5}>
          {data.sprints.map((sprint) => {
            const sprintIssues = filterByEpic(sprint.issues);
            return (
              <Paper
                key={sprint.id}
                variant="outlined"
                sx={{ p: { xs: 1.75, sm: 2.25 }, borderRadius: '20px' }}
              >
                <Stack
                  direction={{ xs: 'column', md: 'row' }}
                  spacing={1.5}
                  sx={{ mb: 1.5, justifyContent: 'space-between', alignItems: { md: 'center' } }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        {sprint.name}
                      </Typography>
                      <Chip
                        size="small"
                        color={sprint.status === 'active' ? 'primary' : 'default'}
                        label={sprint.status.toUpperCase()}
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`${sprint.completedPoints} / ${sprint.totalPoints} pts${
                          sprint.capacityPoints ? ` (cap ${sprint.capacityPoints})` : ''
                        }`}
                      />
                      {sprint.startDate && sprint.endDate && (
                        <Typography variant="caption" color="text.secondary">
                          {sprint.startDate.slice(0, 10)} → {sprint.endDate.slice(0, 10)}
                        </Typography>
                      )}
                    </Stack>
                    {sprint.goal && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {sprint.goal}
                      </Typography>
                    )}
                  </Box>

                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                    {canCreateIssue && (
                      <Button
                        size="small"
                        startIcon={<AddOutlined />}
                        onClick={() => setCreateIssueSprintId(sprint.id)}
                      >
                        Add Issue
                      </Button>
                    )}
                    {canManageSprints && (
                      <>
                        <IconButton
                          size="small"
                          onClick={() => setSprintModalState({ open: true, editing: sprint })}
                          aria-label={`Edit ${sprint.name}`}
                        >
                          <EditOutlined fontSize="small" />
                        </IconButton>
                        {sprint.status === 'planned' && (
                          <Button
                            size="small"
                            variant="contained"
                            disabled={hasActiveSprint}
                            startIcon={<PlayArrowOutlined />}
                            onClick={() => setStartTarget(sprint)}
                          >
                            Start Sprint
                          </Button>
                        )}
                        {sprint.status === 'active' && (
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<CheckCircleOutlined />}
                            onClick={() => setCompleteTarget(sprint)}
                          >
                            Complete Sprint
                          </Button>
                        )}
                        {sprint.status === 'planned' && (
                          <IconButton
                            size="small"
                            color="error"
                            onClick={async () => {
                              try {
                                await deleteSprint({
                                  workspaceId: workspaceSlug,
                                  projectId,
                                  sprintId: sprint.id,
                                }).unwrap();
                                toast.success(`Deleted ${sprint.name}`);
                              } catch (err) {
                                const msg = getApiErrorMessage(err, 'Failed to delete sprint');
                                setFeedbackError(msg);
                                toast.error(msg);
                              }
                            }}
                            aria-label={`Delete ${sprint.name}`}
                          >
                            <DeleteOutlined fontSize="small" />
                          </IconButton>
                        )}
                      </>
                    )}
                  </Stack>
                </Stack>

                <DroppableSprintContainer id={`container:sprint:${sprint.id}`}>
                  <SortableContext
                    items={sprintIssues.map((i) => i.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {sprintIssues.length === 0 ? (
                      <Typography variant="body2" color="text.secondary" sx={{ p: 1.5 }}>
                        Drag issues here or use the sprint selector to plan this sprint.
                      </Typography>
                    ) : (
                      <Stack spacing={1}>
                        {sprintIssues.map((issue) => (
                          <SortableBacklogRow
                            key={issue.id}
                            issue={issue}
                            sprints={data.sprints}
                            canManageSprints={canManageSprints}
                            onSelectIssue={setDrawerIssueKey}
                            onMoveSprint={handleMoveSprint}
                          />
                        ))}
                      </Stack>
                    )}
                  </SortableContext>
                </DroppableSprintContainer>
              </Paper>
            );
          })}

          <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.25 }, borderRadius: '20px' }}>
            <Stack
              direction="row"
              sx={{ mb: 1.5, justifyContent: 'space-between', alignItems: 'center' }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Backlog ({visibleBacklog.length})
              </Typography>
            </Stack>

            <DroppableSprintContainer id="container:backlog">
              <SortableContext
                items={visibleBacklog.map((i) => i.id)}
                strategy={verticalListSortingStrategy}
              >
                {visibleBacklog.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 1.5 }}>
                    Backlog is empty. Create a new issue or move items out of a sprint.
                  </Typography>
                ) : (
                  <Stack spacing={1}>
                    {visibleBacklog.map((issue) => (
                      <SortableBacklogRow
                        key={issue.id}
                        issue={issue}
                        sprints={data.sprints}
                        canManageSprints={canManageSprints}
                        onSelectIssue={setDrawerIssueKey}
                        onMoveSprint={handleMoveSprint}
                      />
                    ))}
                  </Stack>
                )}
              </SortableContext>
            </DroppableSprintContainer>
          </Paper>
        </Stack>

        <DragOverlay dropAnimation={SMOOTH_DROP_ANIMATION}>
          {activeDragIssue ? (
            <Box sx={{ width: '100%', maxWidth: 820, opacity: 0.92 }}>
              <BacklogRowContent
                issue={activeDragIssue}
                sprints={data.sprints}
                canManageSprints={false}
                onSelectIssue={() => undefined}
                onMoveSprint={() => undefined}
              />
            </Box>
          ) : null}
        </DragOverlay>
      </DndContext>

      {sprintModalState.open && (
        <SprintFormDialog
          key={sprintModalState.editing?.id ?? 'new'}
          open={sprintModalState.open}
          onClose={() => setSprintModalState({ open: false, editing: null })}
          workspaceId={workspaceSlug}
          projectId={projectId}
          editingSprint={sprintModalState.editing}
          defaultName={`Sprint ${data.sprints.length + data.completedSprintsCount + 1}`}
          onError={setFeedbackError}
        />
      )}

      {startTarget && (
        <StartSprintDialog
          key={startTarget.id}
          open={Boolean(startTarget)}
          onClose={() => setStartTarget(null)}
          workspaceId={workspaceSlug}
          projectId={projectId}
          sprint={startTarget}
          onError={setFeedbackError}
        />
      )}

      {completeTarget && (
        <CompleteSprintDialog
          key={completeTarget.id}
          open={Boolean(completeTarget)}
          onClose={() => setCompleteTarget(null)}
          workspaceId={workspaceSlug}
          projectId={projectId}
          sprint={completeTarget}
          plannedSprints={data.sprints.filter(
            (s) => s.status === 'planned' && s.id !== completeTarget.id,
          )}
          onError={setFeedbackError}
        />
      )}

      {createIssueSprintId !== undefined && (
        <CreateIssueDialog
          open={createIssueSprintId !== undefined}
          onClose={() => setCreateIssueSprintId(undefined)}
          workspaceId={workspaceSlug}
          projectId={projectId}
          workflowStatuses={data.workflowStatuses}
          defaultSprintId={createIssueSprintId}
          onCreated={setDrawerIssueKey}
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
