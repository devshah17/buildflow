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
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useDndSensors } from '@/lib/hooks/useDndSensors';
import { useToast } from '@/lib/hooks/useToast';
import { STATUS_CATEGORIES, type StatusCategory } from '@/lib/config/constants';
import { useUpdateProjectWorkflowMutation } from '@/store/api';

export interface EditableStageItem {
  clientKey: string;
  id?: string;
  name: string;
  category: StatusCategory;
  color: string;
}

const CATEGORY_DEFAULT_COLORS: Record<StatusCategory, string> = {
  todo: '#64748B',
  in_progress: '#2563EB',
  done: '#16A34A',
};

function SortableStageRow({
  stage,
  idx,
  total,
  onChange,
  onMove,
  onRemove,
}: {
  stage: EditableStageItem;
  idx: number;
  total: number;
  onChange: (idx: number, patch: Partial<EditableStageItem>) => void;
  onMove: (idx: number, delta: -1 | 1) => void;
  onRemove: (idx: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stage.clientKey,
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
        spacing={1.25}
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
          aria-label={`Drag stage ${stage.name}`}
        >
          <DragIndicatorOutlined fontSize="small" />
        </Box>

        <TextField
          size="small"
          type="color"
          value={stage.color}
          onChange={(e) => onChange(idx, { color: e.target.value })}
          sx={{ width: 56 }}
          aria-label={`Stage color for ${stage.name}`}
        />

        <TextField
          size="small"
          label="Stage Name"
          required
          value={stage.name}
          onChange={(e) => onChange(idx, { name: e.target.value })}
          sx={{ flex: 1, minWidth: { xs: '100%', sm: 160 } }}
        />

        <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 145 } }}>
          <InputLabel id={`stage-cat-${stage.clientKey}`}>Category</InputLabel>
          <Select
            labelId={`stage-cat-${stage.clientKey}`}
            label="Category"
            value={stage.category}
            onChange={(e) => {
              const nextCat = e.target.value as StatusCategory;
              onChange(idx, {
                category: nextCat,
                color:
                  stage.color === CATEGORY_DEFAULT_COLORS[stage.category]
                    ? CATEGORY_DEFAULT_COLORS[nextCat]
                    : stage.color,
              });
            }}
          >
            {STATUS_CATEGORIES.map((cat) => (
              <MenuItem key={cat} value={cat}>
                {cat === 'todo' ? 'To Do' : cat === 'in_progress' ? 'In Progress' : 'Done'}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Stack direction="row" spacing={0.25}>
          <IconButton
            size="small"
            disabled={idx === 0}
            onClick={() => onMove(idx, -1)}
            aria-label={`Move ${stage.name} up`}
          >
            <ArrowUpwardOutlined fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            disabled={idx === total - 1}
            onClick={() => onMove(idx, 1)}
            aria-label={`Move ${stage.name} down`}
          >
            <ArrowDownwardOutlined fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            color="error"
            disabled={total <= 1}
            onClick={() => onRemove(idx)}
            aria-label={`Delete stage ${stage.name}`}
          >
            <DeleteOutlined fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>
    </Paper>
  );
}

interface WorkflowStagesDialogProps {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  workflowName: string;
  initialStatuses: Array<{
    id: string;
    name: string;
    category: StatusCategory;
    color: string;
    order: number;
  }>;
}

export function WorkflowStagesDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  workflowName,
  initialStatuses,
}: WorkflowStagesDialogProps) {
  const [name, setName] = useState(workflowName);
  const [stages, setStages] = useState<EditableStageItem[]>(() =>
    [...initialStatuses]
      .sort((a, b) => a.order - b.order)
      .map((s) => ({
        clientKey: s.id,
        id: s.id,
        name: s.name,
        category: s.category,
        color: s.color || CATEGORY_DEFAULT_COLORS[s.category],
      })),
  );
  const [syncBoards, setSyncBoards] = useState(true);
  const [newStageName, setNewStageName] = useState('');
  const [newStageCat, setNewStageCat] = useState<StatusCategory>('in_progress');
  const [newStageColor, setNewStageColor] = useState('#2563EB');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toast = useToast();
  const [updateWorkflow, { isLoading }] = useUpdateProjectWorkflowMutation();

  const sensors = useDndSensors(5, false);

  const handleAddStage = () => {
    const trimmed = newStageName.trim();
    if (!trimmed) {
      setErrorMsg('Enter a stage name before adding');
      return;
    }
    if (stages.some((s) => s.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg(`Stage "${trimmed}" already exists`);
      return;
    }
    setErrorMsg(null);
    setStages((prev) => [
      ...prev,
      {
        clientKey: `new-${Date.now()}-${prev.length}`,
        name: trimmed,
        category: newStageCat,
        color: newStageColor,
      },
    ]);
    setNewStageName('');
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setStages((prev) => {
      const oldIdx = prev.findIndex((s) => s.clientKey === String(active.id));
      const newIdx = prev.findIndex((s) => s.clientKey === String(over.id));
      if (oldIdx < 0 || newIdx < 0) return prev;
      return arrayMove(prev, oldIdx, newIdx);
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (stages.length === 0) {
      setErrorMsg('Workflow must keep at least one stage');
      return;
    }
    if (stages.some((s) => !s.name.trim())) {
      setErrorMsg('All stages must have a name');
      return;
    }

    try {
      await updateWorkflow({
        workspaceId,
        projectId,
        name: name.trim() || undefined,
        statuses: stages.map((s, idx) => ({
          ...(s.id ? { id: s.id } : {}),
          name: s.name.trim(),
          category: s.category,
          color: s.color,
          order: idx,
        })),
        syncBoards,
      }).unwrap();
      toast.success('Workflow stages saved');
      onClose();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to save workflow stages');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <Box component="form" onSubmit={handleSave}>
        <DialogTitle>Manage Workflow Stages</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

            <TextField
              label="Workflow Name"
              size="small"
              fullWidth
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <Typography variant="caption" color="text.secondary">
              Drag stages to reorder progression. Issues in any removed stage are safely moved to the first remaining stage.
            </Typography>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={stages.map((s) => s.clientKey)}
                strategy={verticalListSortingStrategy}
              >
                <Stack spacing={1.25}>
                  {stages.map((st, idx) => (
                    <SortableStageRow
                      key={st.clientKey}
                      stage={st}
                      idx={idx}
                      total={stages.length}
                      onChange={(rowIdx, patch) =>
                        setStages((prev) =>
                          prev.map((item, i) => (i === rowIdx ? { ...item, ...patch } : item)),
                        )
                      }
                      onMove={(rowIdx, delta) =>
                        setStages((prev) => arrayMove(prev, rowIdx, rowIdx + delta))
                      }
                      onRemove={(rowIdx) =>
                        setStages((prev) => prev.filter((_, i) => i !== rowIdx))
                      }
                    />
                  ))}
                </Stack>
              </SortableContext>
            </DndContext>

            <Divider />

            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Add New Stage
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ alignItems: { sm: 'center' } }}>
              <TextField
                size="small"
                type="color"
                value={newStageColor}
                onChange={(e) => setNewStageColor(e.target.value)}
                sx={{ width: 56 }}
                aria-label="New stage color"
              />
              <TextField
                size="small"
                label="Stage Name"
                placeholder="e.g., QA Testing, Blocked, Staging"
                value={newStageName}
                onChange={(e) => setNewStageName(e.target.value)}
                sx={{ flex: 1 }}
              />
              <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 145 } }}>
                <InputLabel id="new-stage-cat-label">Category</InputLabel>
                <Select
                  labelId="new-stage-cat-label"
                  label="Category"
                  value={newStageCat}
                  onChange={(e) => {
                    const nextCat = e.target.value as StatusCategory;
                    setNewStageCat(nextCat);
                    setNewStageColor(CATEGORY_DEFAULT_COLORS[nextCat]);
                  }}
                >
                  <MenuItem value="todo">To Do</MenuItem>
                  <MenuItem value="in_progress">In Progress</MenuItem>
                  <MenuItem value="done">Done</MenuItem>
                </Select>
              </FormControl>
              <Button
                variant="outlined"
                startIcon={<AddOutlined />}
                onClick={handleAddStage}
                sx={{ whiteSpace: 'nowrap' }}
              >
                Add Stage
              </Button>
            </Stack>

            <FormControlLabel
              control={
                <Checkbox
                  checked={syncBoards}
                  onChange={(e) => setSyncBoards(e.target.checked)}
                />
              }
              label="Automatically create & sync board columns for updated stages"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Save Stages'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
