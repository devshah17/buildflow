'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { memo, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useToast } from '@/lib/hooks/useToast';
import {
  useCreateSprintMutation,
  useStartSprintMutation,
  useUpdateSprintMutation,
  type BacklogSprintDto,
} from '@/store/api';

export const SprintFormDialog = memo(function SprintFormDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  editingSprint,
  defaultName,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  editingSprint: BacklogSprintDto | null;
  defaultName: string;
  onError?: (msg: string) => void;
}) {
  const [name, setName] = useState(editingSprint?.name ?? defaultName);
  const [goal, setGoal] = useState(editingSprint?.goal ?? '');
  const [start, setStart] = useState(
    editingSprint?.startDate ? editingSprint.startDate.slice(0, 10) : '',
  );
  const [end, setEnd] = useState(
    editingSprint?.endDate ? editingSprint.endDate.slice(0, 10) : '',
  );
  const [capacity, setCapacity] = useState(
    editingSprint?.capacityPoints !== null && editingSprint?.capacityPoints !== undefined
      ? String(editingSprint.capacityPoints)
      : '',
  );

  const [createSprint, { isLoading: creating }] = useCreateSprintMutation();
  const [updateSprint, { isLoading: updating }] = useUpdateSprintMutation();
  const toast = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: name.trim(),
      goal: goal.trim(),
      startDate: start ? new Date(start).toISOString() : null,
      endDate: end ? new Date(end).toISOString() : null,
      capacityPoints: capacity !== '' ? Number(capacity) : null,
    };

    try {
      if (editingSprint) {
        await updateSprint({
          workspaceId,
          projectId,
          sprintId: editingSprint.id,
          ...payload,
        }).unwrap();
        toast.success(`Sprint "${payload.name}" updated`);
      } else {
        await createSprint({ workspaceId, projectId, ...payload }).unwrap();
        toast.success(`Sprint "${payload.name}" created`);
      }
      onClose();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to save sprint');
      onError?.(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle>{editingSprint ? 'Edit Sprint' : 'Create Sprint'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Sprint Name"
              required
              fullWidth
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <TextField
              label="Sprint Goal"
              multiline
              rows={2}
              fullWidth
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Start Date"
                type="date"
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
              <TextField
                label="End Date"
                type="date"
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
              <TextField
                label="Capacity (pts)"
                type="number"
                fullWidth
                slotProps={{ htmlInput: { min: 0 } }}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={creating || updating}>
            Save Sprint
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
});

export const StartSprintDialog = memo(function StartSprintDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  sprint,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  sprint: BacklogSprintDto;
  onError?: (msg: string) => void;
}) {
  const [goal, setGoal] = useState(sprint.goal);
  const [startDate, setStartDate] = useState(() =>
    sprint.startDate ? sprint.startDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = useState(() =>
    sprint.endDate
      ? sprint.endDate.slice(0, 10)
      : new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  );
  const [startSprint, { isLoading }] = useStartSprintMutation();
  const toast = useToast();

  const handleConfirm = async () => {
    try {
      await startSprint({
        workspaceId,
        projectId,
        sprintId: sprint.id,
        goal: goal.trim(),
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
      }).unwrap();
      toast.success(`Started ${sprint.name}`);
      onClose();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to start sprint');
      onError?.(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Start {sprint.name}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Sprint Goal"
            fullWidth
            multiline
            rows={2}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
          />
          <TextField
            label="Start Date"
            type="date"
            required
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <TextField
            label="End Date"
            type="date"
            required
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={isLoading || !startDate || !endDate}
          onClick={handleConfirm}
        >
          {isLoading ? 'Starting...' : 'Start Sprint'}
        </Button>
      </DialogActions>
    </Dialog>
  );
});
