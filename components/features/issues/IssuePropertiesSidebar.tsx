'use client';

import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import OutlinedInput from '@mui/material/OutlinedInput';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { memo } from 'react';
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  type IssuePriority,
  type IssueType,
} from '@/lib/config/constants';
import type {
  IssueComponentDto,
  IssueDetailDto,
  IssueLabelDto,
  IssueSummaryDto,
} from '@/store/api';

interface IssuePropertiesSidebarProps {
  issue: IssueDetailDto;
  canEdit: boolean;
  canAssign: boolean;
  canTransition: boolean;
  members: Array<{ userId: string; name: string }>;
  epics: IssueSummaryDto[];
  labels: IssueLabelDto[];
  components: IssueComponentDto[];
  onApplyFieldUpdate: (patch: Record<string, unknown>, successMsg?: string) => void;
  onSelectIssueKey?: (issueKey: string) => void;
}

export const IssuePropertiesSidebar = memo(function IssuePropertiesSidebar({
  issue,
  canEdit,
  canAssign,
  canTransition,
  members,
  epics,
  labels,
  components,
  onApplyFieldUpdate,
  onSelectIssueKey,
}: IssuePropertiesSidebarProps) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '20px' }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
        Properties
      </Typography>
      <Stack spacing={2}>
        <FormControl fullWidth size="small" disabled={!canTransition}>
          <InputLabel id="detail-status-label">Status</InputLabel>
          <Select
            labelId="detail-status-label"
            label="Status"
            value={issue.statusId}
            onChange={(e) => onApplyFieldUpdate({ statusId: e.target.value }, 'Status updated')}
          >
            {issue.workflowStatuses.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl fullWidth size="small" disabled={!canEdit}>
          <InputLabel id="detail-type-label">Issue Type</InputLabel>
          <Select
            labelId="detail-type-label"
            label="Issue Type"
            value={issue.type}
            onChange={(e) =>
              onApplyFieldUpdate({ type: e.target.value as IssueType }, 'Type updated')
            }
          >
            {ISSUE_TYPES.map((t) => (
              <MenuItem key={t} value={t}>
                {t.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl fullWidth size="small" disabled={!canEdit}>
          <InputLabel id="detail-priority-label">Priority</InputLabel>
          <Select
            labelId="detail-priority-label"
            label="Priority"
            value={issue.priority}
            onChange={(e) =>
              onApplyFieldUpdate({ priority: e.target.value as IssuePriority }, 'Priority updated')
            }
          >
            {ISSUE_PRIORITIES.map((p) => (
              <MenuItem key={p} value={p}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl fullWidth size="small" disabled={!canAssign}>
          <InputLabel id="detail-assignee-label">Assignee</InputLabel>
          <Select
            labelId="detail-assignee-label"
            label="Assignee"
            value={issue.assignee?.id ?? ''}
            onChange={(e) =>
              onApplyFieldUpdate({ assigneeId: e.target.value || null }, 'Assignee updated')
            }
          >
            <MenuItem value="">Unassigned</MenuItem>
            {members.map((m) => (
              <MenuItem key={m.userId} value={m.userId}>
                {m.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {issue.type !== 'epic' && (
          <FormControl fullWidth size="small" disabled={!canEdit}>
            <InputLabel id="detail-epic-label">Epic</InputLabel>
            <Select
              labelId="detail-epic-label"
              label="Epic"
              value={issue.epicId ?? ''}
              onChange={(e) =>
                onApplyFieldUpdate({ epicId: e.target.value || null }, 'Epic updated')
              }
            >
              <MenuItem value="">None</MenuItem>
              {epics.map((ep) => (
                <MenuItem key={ep.id} value={ep.id}>
                  {ep.key} — {ep.title}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        <FormControl fullWidth size="small" disabled={!canEdit}>
          <InputLabel id="detail-labels-label">Labels</InputLabel>
          <Select
            labelId="detail-labels-label"
            multiple
            value={issue.labelIds}
            onChange={(e) =>
              onApplyFieldUpdate(
                {
                  labelIds:
                    typeof e.target.value === 'string' ? [e.target.value] : e.target.value,
                },
                'Labels updated',
              )
            }
            input={<OutlinedInput label="Labels" />}
            renderValue={(selected) => (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {selected.map((id) => {
                  const found = labels.find((l) => l.id === id);
                  return <Chip key={id} size="small" label={found?.name ?? id} />;
                })}
              </Box>
            )}
          >
            {labels.map((label) => (
              <MenuItem key={label.id} value={label.id}>
                {label.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl fullWidth size="small" disabled={!canEdit}>
          <InputLabel id="detail-components-label">Components</InputLabel>
          <Select
            labelId="detail-components-label"
            multiple
            value={issue.componentIds}
            onChange={(e) =>
              onApplyFieldUpdate(
                {
                  componentIds:
                    typeof e.target.value === 'string' ? [e.target.value] : e.target.value,
                },
                'Components updated',
              )
            }
            input={<OutlinedInput label="Components" />}
            renderValue={(selected) => (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {selected.map((id) => {
                  const found = components.find((c) => c.id === id);
                  return <Chip key={id} size="small" label={found?.name ?? id} />;
                })}
              </Box>
            )}
          >
            {components.map((comp) => (
              <MenuItem key={comp.id} value={comp.id}>
                {comp.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <TextField
          label="Story Points"
          type="number"
          size="small"
          disabled={!canEdit}
          defaultValue={issue.storyPoints ?? ''}
          onBlur={(e) => {
            const next = e.target.value === '' ? null : Number(e.target.value);
            if (next !== issue.storyPoints) {
              onApplyFieldUpdate({ storyPoints: next }, 'Story points updated');
            }
          }}
        />

        <TextField
          label="Due Date"
          type="date"
          size="small"
          disabled={!canEdit}
          slotProps={{ inputLabel: { shrink: true } }}
          defaultValue={issue.dueDate ? issue.dueDate.slice(0, 10) : ''}
          onChange={(e) =>
            onApplyFieldUpdate(
              { dueDate: e.target.value ? new Date(e.target.value).toISOString() : null },
              'Due date updated',
            )
          }
        />

        <Divider />

        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
            Reporter
          </Typography>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Avatar sx={{ width: 24, height: 24, fontSize: '0.75rem' }}>
              {issue.reporter?.name?.charAt(0).toUpperCase() ?? '?'}
            </Avatar>
            <Typography variant="body2">{issue.reporter?.name ?? 'Unknown'}</Typography>
          </Stack>
        </Box>

        {issue.parentIssue && (
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
              Parent Issue
            </Typography>
            <Button
              size="small"
              onClick={() => onSelectIssueKey?.(issue.parentIssue!.key)}
              sx={{ p: 0, textTransform: 'none', fontWeight: 600 }}
            >
              {issue.parentIssue.key} — {issue.parentIssue.title}
            </Button>
          </Box>
        )}

        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
            Watchers ({issue.watchers.length})
          </Typography>
          <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap' }}>
            {issue.watchers.map((w) => (
              <Chip key={w.id} size="small" label={w.name} variant="outlined" />
            ))}
          </Stack>
        </Box>
      </Stack>
    </Paper>
  );
});
