'use client';

import { useDroppable } from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import DragIndicatorOutlined from '@mui/icons-material/DragIndicatorOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { memo } from 'react';
import {
  IssuePriorityChip,
  IssueTypeBadge,
  STATUS_CATEGORY_COLOR,
} from '@/components/ui/IssueTypeBadge';
import type { BacklogSprintDto } from '@/store/api';

export type BacklogIssueItem = BacklogSprintDto['issues'][number];

export const BacklogRowContent = memo(function BacklogRowContent({
  issue,
  sprints,
  canManageSprints,
  onSelectIssue,
  onMoveSprint,
  dragRowProps,
}: {
  issue: BacklogIssueItem;
  sprints: BacklogSprintDto[];
  canManageSprints: boolean;
  onSelectIssue: (key: string) => void;
  onMoveSprint: (issueId: string, sprintId: string | null) => void;
  dragRowProps?: Record<string, unknown>;
}) {
  return (
    <Paper
      variant="outlined"
      {...(dragRowProps ?? {})}
      sx={{
        p: 1.5,
        borderRadius: '16px',
        cursor: canManageSprints ? 'grab' : 'pointer',
        userSelect: 'none',
        transition: 'border-color 180ms ease, box-shadow 180ms ease, transform 160ms ease',
        '&:active': canManageSprints ? { cursor: 'grabbing' } : undefined,
        '&:hover': {
          borderColor: 'primary.main',
          boxShadow: '0 6px 20px -6px rgba(0, 113, 227, 0.14)',
        },
      }}
      onClick={() => onSelectIssue(issue.key)}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.25}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
          {canManageSprints && (
            <DragIndicatorOutlined
              fontSize="small"
              sx={{ color: 'text.disabled', flexShrink: 0 }}
            />
          )}
          <IssueTypeBadge type={issue.type} />
          <Typography
            variant="caption"
            sx={{ fontFamily: 'monospace', fontWeight: 700, whiteSpace: 'nowrap' }}
          >
            {issue.key}
          </Typography>
          <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
            {issue.title}
          </Typography>
          {issue.epicKey && (
            <Chip
              size="small"
              label={issue.epicKey}
              sx={{
                height: 20,
                fontSize: '0.7rem',
                color: issue.epicColor || '#7C3AED',
                bgcolor: 'rgba(124, 58, 237, 0.1)',
              }}
            />
          )}
        </Stack>

        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' } }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <Chip
            size="small"
            color={STATUS_CATEGORY_COLOR[issue.statusCategory]}
            label={issue.statusName}
          />
          <IssuePriorityChip priority={issue.priority} />
          {issue.storyPoints !== null && (
            <Chip size="small" variant="outlined" label={`${issue.storyPoints} pts`} />
          )}
          {issue.assignee && (
            <Tooltip title={issue.assignee.name}>
              <Avatar sx={{ width: 22, height: 22, fontSize: '0.7rem' }}>
                {issue.assignee.name.charAt(0).toUpperCase()}
              </Avatar>
            </Tooltip>
          )}
          {canManageSprints && (
            <Select
              size="small"
              value={issue.sprintId ?? ''}
              displayEmpty
              onChange={(e) => onMoveSprint(issue.id, e.target.value || null)}
              sx={{
                minWidth: { xs: '100%', sm: 140 },
                flex: { xs: '1 1 100%', sm: '0 0 auto' },
                height: 30,
                fontSize: '0.8rem',
              }}
              aria-label={`Move ${issue.key} to sprint`}
            >
              <MenuItem value="">Backlog</MenuItem>
              {sprints.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </Select>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
});

export const SortableBacklogRow = memo(function SortableBacklogRow({
  issue,
  sprints,
  canManageSprints,
  onSelectIssue,
  onMoveSprint,
}: {
  issue: BacklogIssueItem;
  sprints: BacklogSprintDto[];
  canManageSprints: boolean;
  onSelectIssue: (key: string) => void;
  onMoveSprint: (issueId: string, sprintId: string | null) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: issue.id,
    disabled: !canManageSprints,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <Box ref={setNodeRef} style={style}>
      <BacklogRowContent
        issue={issue}
        sprints={sprints}
        canManageSprints={canManageSprints}
        onSelectIssue={onSelectIssue}
        onMoveSprint={onMoveSprint}
        dragRowProps={canManageSprints ? { ...attributes, ...listeners } : undefined}
      />
    </Box>
  );
});

export function DroppableSprintContainer({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <Box
      ref={setNodeRef}
      sx={{
        minHeight: 56,
        borderRadius: 1.5,
        p: 0.5,
        transition: 'background-color 160ms ease',
        bgcolor: isOver ? 'action.selected' : 'transparent',
      }}
    >
      {children}
    </Box>
  );
}
