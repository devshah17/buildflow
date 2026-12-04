'use client';

import Box from '@mui/material/Box';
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
import TextField from '@mui/material/TextField';
import { memo, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useToast } from '@/lib/hooks/useToast';
import type { BoardType } from '@/models/Board';
import { useCreateBoardMutation } from '@/store/api';

interface CreateBoardDialogProps {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  onCreated: (boardId: string) => void;
  onError?: (msg: string) => void;
}

export const CreateBoardDialog = memo(function CreateBoardDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  onCreated,
  onError,
}: CreateBoardDialogProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<BoardType>('kanban');
  const [createBoard, { isLoading }] = useCreateBoardMutation();
  const toast = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const created = await createBoard({
        workspaceId,
        projectId,
        name: name.trim(),
        type,
      }).unwrap();
      toast.success(`Board "${created.name}" created`);
      setName('');
      onCreated(created.id);
      onClose();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create board');
      onError?.(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle>Create Board</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Board Name"
              required
              fullWidth
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Sprint Execution Board"
            />
            <FormControl fullWidth size="small">
              <InputLabel id="new-board-type-label">Board Type</InputLabel>
              <Select
                labelId="new-board-type-label"
                label="Board Type"
                value={type}
                onChange={(e) => setType(e.target.value as BoardType)}
              >
                <MenuItem value="kanban">Kanban</MenuItem>
                <MenuItem value="scrum">Scrum</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isLoading}>
            {isLoading ? 'Creating...' : 'Create Board'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
});
