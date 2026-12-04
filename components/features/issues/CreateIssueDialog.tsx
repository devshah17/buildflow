'use client';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import Grid from '@mui/material/Grid';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useToast } from '@/lib/hooks/useToast';
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  type IssuePriority,
  type IssueType,
  type StatusCategory,
} from '@/lib/config/constants';
import {
  useCreateIssueMutation,
  useGetWorkspaceMembersQuery,
  useListIssuesQuery,
  useListProjectComponentsQuery,
  useListProjectLabelsQuery,
} from '@/store/api';

interface CreateIssueDialogProps {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
  workflowStatuses: Array<{
    id: string;
    name: string;
    category: StatusCategory;
    color: string;
    order: number;
  }>;
  defaultIssueType?: IssueType;
  defaultSprintId?: string | null;
  parentIssue?: { id: string; key: string; title: string } | null;
  onCreated?: (issueKey: string) => void;
}

export function CreateIssueDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  workflowStatuses,
  defaultIssueType = 'task',
  defaultSprintId = null,
  parentIssue = null,
  onCreated,
}: CreateIssueDialogProps) {
  const initialStatusId = workflowStatuses[0]?.id ?? '';

  const [type, setType] = useState<IssueType>(parentIssue ? 'subtask' : defaultIssueType);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [acceptanceCriteria, setAcceptanceCriteria] = useState('');
  const [statusId, setStatusId] = useState(initialStatusId);
  const [priority, setPriority] = useState<IssuePriority>('medium');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [epicId, setEpicId] = useState<string>('');
  const [labelIds, setLabelIds] = useState<string[]>([]);
  const [componentIds, setComponentIds] = useState<string[]>([]);
  const [storyPoints, setStoryPoints] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>('');
  const [epicColor, setEpicColor] = useState('#7C3AED');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: membersData } = useGetWorkspaceMembersQuery(
    { workspaceId, limit: 100 },
    { skip: !open },
  );
  const { data: labels } = useListProjectLabelsQuery({ workspaceId, projectId }, { skip: !open });
  const { data: components } = useListProjectComponentsQuery(
    { workspaceId, projectId },
    { skip: !open },
  );
  const { data: epicsData } = useListIssuesQuery(
    { workspaceId, projectId, type: 'epic', limit: 100 },
    { skip: !open },
  );

  const toast = useToast();
  const [createIssue, { isLoading }] = useCreateIssueMutation();

  const members = membersData?.items ?? [];
  const epics = epicsData?.items ?? [];
  const effectiveStatusId = statusId || initialStatusId;

  const resetForm = () => {
    setType(parentIssue ? 'subtask' : defaultIssueType);
    setTitle('');
    setDescription('');
    setAcceptanceCriteria('');
    setStatusId(initialStatusId);
    setPriority('medium');
    setAssigneeId('');
    setEpicId('');
    setLabelIds([]);
    setComponentIds([]);
    setStoryPoints('');
    setStartDate('');
    setDueDate('');
    setEstimatedMinutes('');
    setErrorMsg(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (title.trim().length < 2) {
      setErrorMsg('Title must be at least 2 characters');
      return;
    }

    try {
      const created = await createIssue({
        workspaceId,
        projectId,
        type,
        title: title.trim(),
        description,
        acceptanceCriteria,
        statusId: effectiveStatusId || undefined,
        priority,
        assigneeId: assigneeId || null,
        sprintId: defaultSprintId ?? null,
        epicId: epicId || null,
        parentId: parentIssue?.id ?? null,
        labelIds,
        componentIds,
        storyPoints: storyPoints !== '' ? Number(storyPoints) : null,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        estimatedMinutes: estimatedMinutes !== '' ? Number(estimatedMinutes) : null,
        epicColor: type === 'epic' ? epicColor : undefined,
      }).unwrap();

      resetForm();
      onClose();
      toast.success(`Issue ${created.key} created`);
      onCreated?.(created.key);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create issue');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md">
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle>
          {parentIssue ? `Create Subtask under ${parentIssue.key}` : 'Create Issue'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="create-issue-type-label">Issue Type</InputLabel>
                  <Select
                    labelId="create-issue-type-label"
                    label="Issue Type"
                    value={type}
                    onChange={(e) => setType(e.target.value as IssueType)}
                  >
                    {ISSUE_TYPES.map((t) => (
                      <MenuItem key={t} value={t}>
                        {t.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="create-issue-status-label">Status</InputLabel>
                  <Select
                    labelId="create-issue-status-label"
                    label="Status"
                    value={effectiveStatusId}
                    onChange={(e) => setStatusId(e.target.value)}
                  >
                    {workflowStatuses.map((s) => (
                      <MenuItem key={s.id} value={s.id}>
                        {s.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="create-issue-priority-label">Priority</InputLabel>
                  <Select
                    labelId="create-issue-priority-label"
                    label="Priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as IssuePriority)}
                  >
                    {ISSUE_PRIORITIES.map((p) => (
                      <MenuItem key={p} value={p}>
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <TextField
              label="Summary / Title"
              required
              fullWidth
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Implement OAuth token refresh interceptor"
            />

            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 0.75, display: 'block' }}>
                Description
              </Typography>
              <RichTextEditor value={description} onChange={setDescription} minHeight={130} />
            </Box>

            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 0.75, display: 'block' }}>
                Acceptance Criteria
              </Typography>
              <RichTextEditor
                value={acceptanceCriteria}
                onChange={setAcceptanceCriteria}
                minHeight={90}
              />
            </Box>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="create-issue-assignee-label">Assignee</InputLabel>
                  <Select
                    labelId="create-issue-assignee-label"
                    label="Assignee"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                  >
                    <MenuItem value="">Unassigned</MenuItem>
                    {members.map((m) => (
                      <MenuItem key={m.userId} value={m.userId}>
                        {m.user?.name || m.user?.email || m.userId}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small" disabled={type === 'epic'}>
                  <InputLabel id="create-issue-epic-label">Parent Epic</InputLabel>
                  <Select
                    labelId="create-issue-epic-label"
                    label="Parent Epic"
                    value={epicId}
                    onChange={(e) => setEpicId(e.target.value)}
                  >
                    <MenuItem value="">None</MenuItem>
                    {epics.map((ep) => (
                      <MenuItem key={ep.id} value={ep.id}>
                        {ep.key} — {ep.title}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="create-issue-labels-label">Labels</InputLabel>
                  <Select
                    labelId="create-issue-labels-label"
                    multiple
                    value={labelIds}
                    onChange={(e) =>
                      setLabelIds(typeof e.target.value === 'string' ? [e.target.value] : e.target.value)
                    }
                    input={<OutlinedInput label="Labels" />}
                    renderValue={(selected) => (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {selected.map((id) => {
                          const found = labels?.find((l) => l.id === id);
                          return <Chip key={id} size="small" label={found?.name ?? id} />;
                        })}
                      </Box>
                    )}
                  >
                    {(labels ?? []).map((label) => (
                      <MenuItem key={label.id} value={label.id}>
                        <Box
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            bgcolor: label.color,
                            mr: 1,
                          }}
                        />
                        {label.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="create-issue-components-label">Components</InputLabel>
                  <Select
                    labelId="create-issue-components-label"
                    multiple
                    value={componentIds}
                    onChange={(e) =>
                      setComponentIds(
                        typeof e.target.value === 'string' ? [e.target.value] : e.target.value,
                      )
                    }
                    input={<OutlinedInput label="Components" />}
                    renderValue={(selected) => (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {selected.map((id) => {
                          const found = components?.find((c) => c.id === id);
                          return <Chip key={id} size="small" label={found?.name ?? id} />;
                        })}
                      </Box>
                    )}
                  >
                    {(components ?? []).map((comp) => (
                      <MenuItem key={comp.id} value={comp.id}>
                        {comp.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 3 }}>
                <TextField
                  label="Story Points"
                  type="number"
                  size="small"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0, max: 1000 } }}
                  value={storyPoints}
                  onChange={(e) => setStoryPoints(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <TextField
                  label="Estimate (mins)"
                  type="number"
                  size="small"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0 } }}
                  value={estimatedMinutes}
                  onChange={(e) => setEstimatedMinutes(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <TextField
                  label="Start Date"
                  type="date"
                  size="small"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <TextField
                  label="Due Date"
                  type="date"
                  size="small"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </Grid>
              {type === 'epic' && (
                <Grid size={{ xs: 12, sm: 4 }}>
                  <TextField
                    label="Epic Badge Color"
                    type="color"
                    size="small"
                    fullWidth
                    value={epicColor}
                    onChange={(e) => setEpicColor(e.target.value)}
                  />
                </Grid>
              )}
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isLoading}>
            {isLoading ? 'Creating...' : 'Create Issue'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
