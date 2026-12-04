'use client';

import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { memo, useCallback, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useToast } from '@/lib/hooks/useToast';
import { useCompleteSprintMutation } from '@/store/api';

interface CompleteSprintDialogProps {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  sprint: { id: string; name: string };
  plannedSprints: Array<{ id: string; name: string }>;
  onError?: (message: string) => void;
}

/**
 * Shared modal used across Board and Backlog views to complete an active sprint
 * and route unfinished issues to Backlog or a planned Sprint.
 */
export const CompleteSprintDialog = memo(function CompleteSprintDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  sprint,
  plannedSprints,
  onError,
}: CompleteSprintDialogProps) {
  const [incompleteAction, setIncompleteAction] = useState<'backlog' | 'next_sprint'>('backlog');
  const [targetNextSprintId, setTargetNextSprintId] = useState(plannedSprints[0]?.id ?? '');
  const [completeSprint, { isLoading }] = useCompleteSprintMutation();
  const toast = useToast();

  const handleConfirm = useCallback(async () => {
    try {
      await completeSprint({
        workspaceId,
        projectId,
        sprintId: sprint.id,
        incompleteIssuesAction: incompleteAction,
        targetSprintId: incompleteAction === 'next_sprint' ? targetNextSprintId : null,
      }).unwrap();
      toast.success(`Completed ${sprint.name}`);
      onClose();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to complete sprint');
      onError?.(msg);
      toast.error(msg);
    }
  }, [
    completeSprint,
    incompleteAction,
    onClose,
    onError,
    projectId,
    sprint.id,
    sprint.name,
    targetNextSprintId,
    toast,
    workspaceId,
  ]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Complete {sprint.name}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Choose where to move any incomplete issues remaining in this sprint:
          </Typography>
          <FormControl fullWidth size="small">
            <InputLabel id="complete-sprint-action-label">Incomplete Issues</InputLabel>
            <Select
              labelId="complete-sprint-action-label"
              label="Incomplete Issues"
              value={incompleteAction}
              onChange={(e) =>
                setIncompleteAction(e.target.value as 'backlog' | 'next_sprint')
              }
            >
              <MenuItem value="backlog">Move to Backlog</MenuItem>
              {plannedSprints.length > 0 && (
                <MenuItem value="next_sprint">Move to Planned Sprint</MenuItem>
              )}
            </Select>
          </FormControl>
          {incompleteAction === 'next_sprint' && (
            <FormControl fullWidth size="small">
              <InputLabel id="complete-sprint-target-label">Target Planned Sprint</InputLabel>
              <Select
                labelId="complete-sprint-target-label"
                label="Target Planned Sprint"
                value={targetNextSprintId}
                onChange={(e) => setTargetNextSprintId(e.target.value)}
              >
                {plannedSprints.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={isLoading} onClick={handleConfirm}>
          {isLoading ? 'Completing...' : 'Complete Sprint'}
        </Button>
      </DialogActions>
    </Dialog>
  );
});
