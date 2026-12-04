'use client';

import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DragIndicatorOutlined from '@mui/icons-material/DragIndicatorOutlined';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { memo, useState } from 'react';
import { SortableBoardCard } from '@/components/features/boards/SortableBoardCard';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { STATUS_CATEGORIES, type StatusCategory } from '@/lib/config/constants';
import { useToast } from '@/lib/hooks/useToast';
import {
  useAddWorkflowStageMutation,
  type BoardColumnDto,
  type BoardIssueDto,
} from '@/store/api';

interface DroppableBoardColumnProps {
  column: BoardColumnDto;
  issues: BoardIssueDto[];
  swimlaneId: string;
  enableColumnDrag: boolean;
  showStoryPoints: boolean;
  workflowStatuses: Array<{ id: string; name: string }>;
  canMove: boolean;
  onSelectIssue: (key: string) => void;
  onQuickStatusChange: (issueId: string, statusId: string) => void;
}

export const DroppableBoardColumn = memo(function DroppableBoardColumn({
  column,
  issues,
  swimlaneId,
  enableColumnDrag,
  showStoryPoints,
  workflowStatuses,
  canMove,
  onSelectIssue,
  onQuickStatusChange,
}: DroppableBoardColumnProps) {
  const droppableId = `col:${column.id}:lane:${swimlaneId}`;
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: droppableId });
  const {
    attributes: colAttrs,
    listeners: colListeners,
    setNodeRef: setColSortRef,
    transform: colTransform,
    transition: colTransition,
    isDragging: colDragging,
  } = useSortable({
    id: `col-drag:${column.id}`,
    disabled: !enableColumnDrag,
  });

  const colStyle = {
    transform: CSS.Transform.toString(colTransform),
    transition: colTransition,
    opacity: colDragging ? 0.55 : 1,
  };

  return (
    <Paper
      ref={(node: HTMLDivElement | null) => {
        setDropRef(node);
        if (enableColumnDrag) {
          setColSortRef(node);
        }
      }}
      style={colStyle}
      variant="outlined"
      sx={{
        minWidth: { xs: 280, sm: 290 },
        width: { xs: 'calc(100vw - 44px)', sm: 300, md: 310 },
        maxWidth: 340,
        scrollSnapAlign: 'start',
        flexShrink: 0,
        p: 1.5,
        borderRadius: '20px',
        bgcolor: isOver ? 'action.selected' : 'background.default',
        borderColor: column.wipExceeded ? 'warning.main' : isOver ? 'primary.main' : 'divider',
        transition: 'background-color 160ms ease, border-color 160ms ease',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Stack
        direction="row"
        {...(enableColumnDrag ? { ...colAttrs, ...colListeners } : {})}
        sx={{
          mb: 1.5,
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: enableColumnDrag ? 'grab' : 'default',
          '&:active': enableColumnDrag ? { cursor: 'grabbing' } : undefined,
        }}
      >
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          {enableColumnDrag && (
            <DragIndicatorOutlined sx={{ fontSize: 16, color: 'text.disabled' }} />
          )}
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            {column.name}
          </Typography>
        </Stack>
        <Chip
          size="small"
          color={column.wipExceeded ? 'warning' : 'default'}
          label={
            column.wipLimit ? `${column.issueCount} / ${column.wipLimit}` : column.issueCount
          }
        />
      </Stack>

      <SortableContext items={issues.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <Stack spacing={1.25} sx={{ minHeight: 120, flex: 1 }}>
          {issues.map((issue) => (
            <SortableBoardCard
              key={issue.id}
              issue={issue}
              showStoryPoints={showStoryPoints}
              workflowStatuses={workflowStatuses}
              canMove={canMove}
              onSelectIssue={onSelectIssue}
              onQuickStatusChange={onQuickStatusChange}
            />
          ))}
        </Stack>
      </SortableContext>
    </Paper>
  );
});

export const AddStageColumnPanel = memo(function AddStageColumnPanel({
  workspaceId,
  projectId,
  onError,
}: {
  workspaceId: string;
  projectId: string;
  onError: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<StatusCategory>('in_progress');
  const [addWorkflowStage, { isLoading }] = useAddWorkflowStageMutation();
  const toast = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await addWorkflowStage({
        workspaceId,
        projectId,
        name: trimmed,
        category,
        addBoardColumn: true,
      }).unwrap();
      toast.success(`Stage "${trimmed}" added`);
      setName('');
      setOpen(false);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to add stage');
      onError(msg);
      toast.error(msg);
    }
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        minWidth: { xs: 260, sm: 260 },
        width: { xs: 'calc(100vw - 44px)', sm: 280 },
        maxWidth: 320,
        scrollSnapAlign: 'start',
        flexShrink: 0,
        p: 1.5,
        borderRadius: '20px',
        borderStyle: 'dashed',
        bgcolor: 'background.default',
        alignSelf: 'flex-start',
      }}
    >
      {open ? (
        <Stack component="form" spacing={1.25} onSubmit={handleSubmit}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Add New Stage
          </Typography>
          <TextField
            size="small"
            label="Stage Name"
            placeholder="e.g., QA Testing"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <FormControl size="small" fullWidth>
            <InputLabel id="quick-stage-cat-label">Category</InputLabel>
            <Select
              labelId="quick-stage-cat-label"
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as StatusCategory)}
            >
              {STATUS_CATEGORIES.map((cat) => (
                <MenuItem key={cat} value={cat}>
                  {cat === 'todo' ? 'To Do' : cat === 'in_progress' ? 'In Progress' : 'Done'}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Stack direction="row" spacing={1}>
            <Button type="submit" size="small" variant="contained" disabled={isLoading}>
              {isLoading ? 'Adding...' : 'Add Stage'}
            </Button>
            <Button size="small" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      ) : (
        <Button
          fullWidth
          startIcon={<AddOutlined />}
          onClick={() => setOpen(true)}
          sx={{ justifyContent: 'flex-start' }}
        >
          Add Stage
        </Button>
      )}
    </Paper>
  );
});
