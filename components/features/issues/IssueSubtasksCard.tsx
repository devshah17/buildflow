'use client';

import { closestCenter, DndContext, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DragIndicatorOutlined from '@mui/icons-material/DragIndicatorOutlined';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { memo, useCallback } from 'react';
import { IssueTypeBadge, STATUS_CATEGORY_COLOR } from '@/components/ui/IssueTypeBadge';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import type { IssueType } from '@/lib/config/constants';
import { useDndSensors } from '@/lib/hooks/useDndSensors';
import { useToast } from '@/lib/hooks/useToast';
import { getDragNeighborIds } from '@/lib/utils/fractionalRank';
import { useMoveBoardIssueMutation, type IssueSubtaskDto } from '@/store/api';

const SortableSubtaskRow = memo(function SortableSubtaskRow({
  sub,
  canEdit,
  onSelectIssueKey,
}: {
  sub: IssueSubtaskDto;
  canEdit: boolean;
  onSelectIssueKey?: (issueKey: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sub.id,
    disabled: !canEdit,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };

  return (
    <Paper
      ref={setNodeRef}
      style={style}
      variant="outlined"
      {...(canEdit ? { ...attributes, ...listeners } : {})}
      sx={{
        p: 1.25,
        borderRadius: '14px',
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'flex-start', sm: 'center' },
        gap: 1,
        cursor: canEdit ? 'grab' : 'default',
        '&:active': canEdit ? { cursor: 'grabbing' } : undefined,
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', minWidth: 0, width: { xs: '100%', sm: 'auto' }, flex: 1 }}
      >
        {canEdit && (
          <DragIndicatorOutlined sx={{ fontSize: 16, color: 'text.disabled', flexShrink: 0 }} />
        )}
        <IssueTypeBadge type={sub.type} />
        <Button
          size="small"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onSelectIssueKey?.(sub.key)}
          sx={{ fontWeight: 700, minWidth: 0, p: 0.25, flexShrink: 0 }}
        >
          {sub.key}
        </Button>
        <Typography variant="body2" noWrap sx={{ minWidth: 0, flex: 1 }}>
          {sub.title}
        </Typography>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
        <Chip
          size="small"
          color={STATUS_CATEGORY_COLOR[sub.statusCategory]}
          label={sub.statusName}
        />
        {sub.assignee && (
          <Tooltip title={sub.assignee.name}>
            <Avatar sx={{ width: 22, height: 22, fontSize: '0.7rem' }}>
              {sub.assignee.name.charAt(0).toUpperCase()}
            </Avatar>
          </Tooltip>
        )}
      </Stack>
    </Paper>
  );
});

export const IssueSubtasksCard = memo(function IssueSubtasksCard({
  workspaceId,
  projectId,
  issueType,
  subtasks,
  canCreate,
  canEdit,
  onOpenAddSubtask,
  onSelectIssueKey,
  onError,
}: {
  workspaceId: string;
  projectId: string;
  issueType: IssueType;
  subtasks: IssueSubtaskDto[];
  canCreate: boolean;
  canEdit: boolean;
  onOpenAddSubtask: () => void;
  onSelectIssueKey?: (issueKey: string) => void;
  onError: (msg: string) => void;
}) {
  const [moveBoardIssue] = useMoveBoardIssueMutation();
  const sensors = useDndSensors(6, false);
  const toast = useToast();

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const draggedId = String(active.id);
      const overId = String(over.id);
      const { beforeIssueId, afterIssueId } = getDragNeighborIds(subtasks, draggedId, overId);
      try {
        await moveBoardIssue({
          workspaceId,
          projectId,
          issueId: draggedId,
          beforeIssueId,
          afterIssueId,
        }).unwrap();
        toast.success('Subtask order updated');
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to reorder subtasks');
        onError(msg);
        toast.error(msg);
      }
    },
    [moveBoardIssue, onError, projectId, subtasks, toast, workspaceId],
  );

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '20px' }}>
      <Stack direction="row" sx={{ mb: 1.5, justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Subtasks ({subtasks.length})
        </Typography>
        {canCreate && issueType !== 'subtask' && (
          <Button size="small" startIcon={<AddOutlined />} onClick={onOpenAddSubtask}>
            Add Subtask
          </Button>
        )}
      </Stack>

      {subtasks.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No subtasks yet.
        </Typography>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={subtasks.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <Stack spacing={1}>
              {subtasks.map((sub) => (
                <SortableSubtaskRow
                  key={sub.id}
                  sub={sub}
                  canEdit={canEdit}
                  onSelectIssueKey={onSelectIssueKey}
                />
              ))}
            </Stack>
          </SortableContext>
        </DndContext>
      )}
    </Paper>
  );
});
