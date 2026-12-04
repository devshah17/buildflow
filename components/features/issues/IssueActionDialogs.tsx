'use client';

import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { memo, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useToast } from '@/lib/hooks/useToast';
import {
  useCloneIssueMutation,
  useDeleteIssueMutation,
  useMoveIssueMutation,
  type ProjectSummaryDto,
} from '@/store/api';

export const CloneIssueDialog = memo(function CloneIssueDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  issueId,
  issueKey,
  defaultTitle,
  onCloned,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  issueId: string;
  issueKey: string;
  defaultTitle: string;
  onCloned?: (key: string) => void;
  onError: (msg: string) => void;
}) {
  const [title, setTitle] = useState(`${defaultTitle} (Copy)`);
  const [includeSubtasks, setIncludeSubtasks] = useState(false);
  const [includeLinks, setIncludeLinks] = useState(false);
  const [cloneIssue, { isLoading }] = useCloneIssueMutation();
  const toast = useToast();

  const handleConfirm = async () => {
    try {
      const cloned = await cloneIssue({
        workspaceId,
        projectId,
        issueId,
        title: title.trim() || undefined,
        includeSubtasks,
        includeLinks,
      }).unwrap();
      toast.success(`Cloned into ${cloned.key}`);
      onClose();
      onCloned?.(cloned.key);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to clone issue');
      onError(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Clone {issueKey}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="New Issue Title"
            fullWidth
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={includeSubtasks}
                onChange={(e) => setIncludeSubtasks(e.target.checked)}
              />
            }
            label="Include subtasks"
          />
          <FormControlLabel
            control={
              <Checkbox checked={includeLinks} onChange={(e) => setIncludeLinks(e.target.checked)} />
            }
            label="Include linked issues"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={isLoading} onClick={handleConfirm}>
          {isLoading ? 'Cloning...' : 'Clone Issue'}
        </Button>
      </DialogActions>
    </Dialog>
  );
});

export const MoveIssueDialog = memo(function MoveIssueDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  issueId,
  issueKey,
  otherProjects,
  onMoved,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  issueId: string;
  issueKey: string;
  otherProjects: ProjectSummaryDto[];
  onMoved?: (targetProjectKey: string, newIssueKey: string) => void;
  onError: (msg: string) => void;
}) {
  const [targetProjectId, setTargetProjectId] = useState(otherProjects[0]?.id ?? '');
  const [moveIssue, { isLoading }] = useMoveIssueMutation();
  const toast = useToast();

  const handleConfirm = async () => {
    if (!targetProjectId) return;
    try {
      const moved = await moveIssue({
        workspaceId,
        projectId,
        issueId,
        targetProjectId,
      }).unwrap();
      toast.success(`Moved to ${moved.key}`);
      onClose();
      onMoved?.(moved.targetProjectKey, moved.key);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to move issue');
      onError(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Move {issueKey} to Project</DialogTitle>
      <DialogContent>
        <FormControl fullWidth sx={{ mt: 1 }}>
          <InputLabel id="move-target-project-label">Target Project</InputLabel>
          <Select
            labelId="move-target-project-label"
            label="Target Project"
            value={targetProjectId}
            onChange={(e) => setTargetProjectId(e.target.value)}
          >
            {otherProjects.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.key} — {p.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={isLoading || !targetProjectId} onClick={handleConfirm}>
          {isLoading ? 'Moving...' : 'Move Issue'}
        </Button>
      </DialogActions>
    </Dialog>
  );
});

export const DeleteIssueDialog = memo(function DeleteIssueDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  issueId,
  issueKey,
  onDeleted,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  issueId: string;
  issueKey: string;
  onDeleted?: () => void;
  onError: (msg: string) => void;
}) {
  const [deleteIssue, { isLoading }] = useDeleteIssueMutation();
  const toast = useToast();

  const handleConfirm = async () => {
    try {
      await deleteIssue({ workspaceId, projectId, issueId }).unwrap();
      toast.success(`Deleted ${issueKey}`);
      onClose();
      onDeleted?.();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to delete issue');
      onError(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Delete {issueKey}?</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          This permanently deletes this issue, its comments, links, and activity log.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button color="error" variant="contained" disabled={isLoading} onClick={handleConfirm}>
          {isLoading ? 'Deleting...' : 'Delete'}
        </Button>
      </DialogActions>
    </Dialog>
  );
});
