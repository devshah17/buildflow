'use client';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ArrowDownwardOutlined from '@mui/icons-material/ArrowDownwardOutlined';
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DragIndicatorOutlined from '@mui/icons-material/DragIndicatorOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import OutlinedInput from '@mui/material/OutlinedInput';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useDndSensors } from '@/lib/hooks/useDndSensors';
import { useToast } from '@/lib/hooks/useToast';
import type { StatusCategory } from '@/lib/config/constants';
import type { BoardGroupBy, BoardType } from '@/models/Board';
import {
  useDeleteBoardMutation,
  useUpdateBoardMutation,
  type BoardWorkspaceDto,
} from '@/store/api';

interface EditableColumn {
  id: string;
  name: string;
  statusIds: string[];
  wipLimit: number | null;
  order: number;
}

function SortableColumnConfigRow({
  col,
  idx,
  total,
  workflowStatuses,
  onChangeColumn,
  onMoveColumn,
  onRemoveColumn,
}: {
  col: EditableColumn;
  idx: number;
  total: number;
  workflowStatuses: Array<{ id: string; name: string }>;
  onChangeColumn: (idx: number, patch: Partial<EditableColumn>) => void;
  onMoveColumn: (idx: number, delta: -1 | 1) => void;
  onRemoveColumn: (idx: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: col.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  return (
    <Paper ref={setNodeRef} style={style} variant="outlined" sx={{ p: 1.5, borderRadius: '16px' }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { sm: 'center' } }}
      >
        <Box
          component="span"
          {...attributes}
          {...listeners}
          sx={{
            display: 'inline-flex',
            color: 'text.secondary',
            cursor: 'grab',
            '&:active': { cursor: 'grabbing' },
          }}
          aria-label={`Drag column ${col.name}`}
        >
          <DragIndicatorOutlined fontSize="small" />
        </Box>
        <TextField
          size="small"
          label="Column Name"
          value={col.name}
          onChange={(e) => onChangeColumn(idx, { name: e.target.value })}
          sx={{ minWidth: { xs: '100%', sm: 160 } }}
        />
        <FormControl size="small" fullWidth>
          <InputLabel id={`col-statuses-${col.id}`}>Workflow Statuses</InputLabel>
          <Select
            labelId={`col-statuses-${col.id}`}
            multiple
            value={col.statusIds}
            onChange={(e) =>
              onChangeColumn(idx, {
                statusIds:
                  typeof e.target.value === 'string' ? [e.target.value] : e.target.value,
              })
            }
            input={<OutlinedInput label="Workflow Statuses" />}
            renderValue={(selected) =>
              selected
                .map((id) => workflowStatuses.find((s) => s.id === id)?.name ?? id)
                .join(', ')
            }
          >
            {workflowStatuses.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          size="small"
          label="WIP Limit"
          type="number"
          placeholder="None"
          slotProps={{ htmlInput: { min: 1 } }}
          value={col.wipLimit ?? ''}
          onChange={(e) =>
            onChangeColumn(idx, {
              wipLimit: e.target.value === '' ? null : Number(e.target.value),
            })
          }
          sx={{ width: { xs: '100%', sm: 110 } }}
        />
        <Stack direction="row" spacing={0.25}>
          <IconButton
            size="small"
            disabled={idx === 0}
            onClick={() => onMoveColumn(idx, -1)}
            aria-label="Move column left"
          >
            <ArrowUpwardOutlined fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            disabled={idx === total - 1}
            onClick={() => onMoveColumn(idx, 1)}
            aria-label="Move column right"
          >
            <ArrowDownwardOutlined fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            color="error"
            disabled={total <= 1}
            onClick={() => onRemoveColumn(idx)}
            aria-label="Remove column"
          >
            <DeleteOutlined fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>
    </Paper>
  );
}

interface BoardSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  board: BoardWorkspaceDto['board'];
  workflowStatuses: Array<{
    id: string;
    name: string;
    category: StatusCategory;
    color: string;
    order: number;
  }>;
  canDeleteBoard: boolean;
  onBoardDeleted?: () => void;
}

export function BoardSettingsDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  board,
  workflowStatuses,
  canDeleteBoard,
  onBoardDeleted,
}: BoardSettingsDialogProps) {
  const [name, setName] = useState(board.name);
  const [type, setType] = useState<BoardType>(board.type);
  const [groupBy, setGroupBy] = useState<BoardGroupBy>(board.preferences.groupBy);
  const [showSubtasks, setShowSubtasks] = useState(board.preferences.showSubtasks);
  const [showStoryPoints, setShowStoryPoints] = useState(board.preferences.showStoryPoints);
  const [columns, setColumns] = useState<EditableColumn[]>(
    board.columns.map((c) => ({
      id: c.id,
      name: c.name,
      statusIds: c.statusIds,
      wipLimit: c.wipLimit,
      order: c.order,
    })),
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sensors = useDndSensors(5, false);

  const toast = useToast();
  const [updateBoard, { isLoading: isSaving }] = useUpdateBoardMutation();
  const [deleteBoard, { isLoading: isDeleting }] = useDeleteBoardMutation();

  const handleAddColumn = () => {
    const defaultStatus = workflowStatuses[0]?.id;
    if (!defaultStatus) return;
    setColumns((prev) => [
      ...prev,
      {
        id: `col-${Date.now()}`,
        name: 'New Column',
        statusIds: [defaultStatus],
        wipLimit: null,
        order: prev.length,
      },
    ]);
  };

  const handleMoveColumn = (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= columns.length) return;
    setColumns((prev) =>
      arrayMove(prev, index, targetIndex).map((col, idx) => ({ ...col, order: idx })),
    );
  };

  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setColumns((prev) => {
      const oldIndex = prev.findIndex((c) => c.id === String(active.id));
      const newIndex = prev.findIndex((c) => c.id === String(over.id));
      if (oldIndex < 0 || newIndex < 0) return prev;
      return arrayMove(prev, oldIndex, newIndex).map((col, idx) => ({ ...col, order: idx }));
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (columns.some((c) => c.statusIds.length === 0)) {
      setErrorMsg('Every column must map to at least one workflow status.');
      return;
    }

    try {
      await updateBoard({
        workspaceId,
        projectId,
        boardId: board.id,
        name: name.trim(),
        type,
        columns: columns.map((c, idx) => ({ ...c, order: idx })),
        preferences: { groupBy, showSubtasks, showStoryPoints },
      }).unwrap();
      toast.success('Board configuration updated');
      onClose();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to update board configuration');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async () => {
    setErrorMsg(null);
    try {
      await deleteBoard({ workspaceId, projectId, boardId: board.id }).unwrap();
      toast.success('Board deleted');
      onClose();
      onBoardDeleted?.();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to delete board');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <Box component="form" onSubmit={handleSave}>
        <DialogTitle>Configure Board · {board.name}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Board Name"
                size="small"
                fullWidth
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <FormControl size="small" sx={{ minWidth: 160 }}>
                <InputLabel id="board-settings-type-label">Board Type</InputLabel>
                <Select
                  labelId="board-settings-type-label"
                  label="Board Type"
                  value={type}
                  onChange={(e) => setType(e.target.value as BoardType)}
                >
                  <MenuItem value="kanban">Kanban</MenuItem>
                  <MenuItem value="scrum">Scrum</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel id="board-settings-groupby-label">Swimlanes</InputLabel>
                <Select
                  labelId="board-settings-groupby-label"
                  label="Swimlanes"
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value as BoardGroupBy)}
                >
                  <MenuItem value="none">No grouping</MenuItem>
                  <MenuItem value="assignee">By Assignee</MenuItem>
                  <MenuItem value="priority">By Priority</MenuItem>
                  <MenuItem value="epic">By Epic</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap' }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={showSubtasks}
                    onChange={(e) => setShowSubtasks(e.target.checked)}
                  />
                }
                label="Show subtasks on board"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={showStoryPoints}
                    onChange={(e) => setShowStoryPoints(e.target.checked)}
                  />
                }
                label="Display story points badge"
              />
            </Stack>

            <Divider />

            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Columns & WIP Limits (Drag to reorder)
              </Typography>
              <Button size="small" startIcon={<AddOutlined />} onClick={handleAddColumn}>
                Add Column
              </Button>
            </Stack>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleColumnDragEnd}
            >
              <SortableContext
                items={columns.map((c) => c.id)}
                strategy={verticalListSortingStrategy}
              >
                <Stack spacing={1.5}>
                  {columns.map((col, idx) => (
                    <SortableColumnConfigRow
                      key={col.id}
                      col={col}
                      idx={idx}
                      total={columns.length}
                      workflowStatuses={workflowStatuses}
                      onChangeColumn={(rowIdx, patch) =>
                        setColumns((prev) =>
                          prev.map((item, i) => (i === rowIdx ? { ...item, ...patch } : item)),
                        )
                      }
                      onMoveColumn={handleMoveColumn}
                      onRemoveColumn={(rowIdx) =>
                        setColumns((prev) => prev.filter((_, i) => i !== rowIdx))
                      }
                    />
                  ))}
                </Stack>
              </SortableContext>
            </DndContext>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'space-between', px: 3 }}>
          <Box>
            {canDeleteBoard && (
              <Button color="error" onClick={handleDelete} disabled={isDeleting}>
                {isDeleting ? 'Deleting...' : 'Delete Board'}
              </Button>
            )}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Configuration'}
            </Button>
          </Stack>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
