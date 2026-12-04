'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import DragIndicatorOutlined from '@mui/icons-material/DragIndicatorOutlined';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { memo, useState } from 'react';
import { IssuePriorityChip, IssueTypeBadge } from '@/components/ui/IssueTypeBadge';
import type { BoardIssueDto } from '@/store/api';

export interface BoardCardProps {
  issue: BoardIssueDto;
  showStoryPoints: boolean;
  workflowStatuses: Array<{ id: string; name: string }>;
  canMove: boolean;
  onSelectIssue: (key: string) => void;
  onQuickStatusChange: (issueId: string, statusId: string) => void;
}

export const BoardCardContent = memo(function BoardCardContent({
  issue,
  showStoryPoints,
  workflowStatuses,
  canMove,
  onSelectIssue,
  onQuickStatusChange,
  dragCardProps,
}: BoardCardProps & { dragCardProps?: Record<string, unknown> }) {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  return (
    <Paper
      variant="outlined"
      {...(dragCardProps ?? {})}
      sx={{
        p: 1.75,
        borderRadius: '16px',
        bgcolor: 'background.paper',
        cursor: canMove ? 'grab' : 'pointer',
        userSelect: 'none',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
        transition:
          'border-color 180ms ease, box-shadow 200ms cubic-bezier(0.25, 0.1, 0.25, 1), transform 180ms cubic-bezier(0.25, 0.1, 0.25, 1)',
        '&:active': canMove ? { cursor: 'grabbing' } : undefined,
        '&:hover': {
          borderColor: 'primary.main',
          boxShadow: '0 10px 26px -8px rgba(0, 113, 227, 0.18)',
          transform: 'translateY(-2px)',
        },
      }}
      onClick={() => onSelectIssue(issue.key)}
    >
      <Stack spacing={1}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            {canMove && (
              <DragIndicatorOutlined sx={{ fontSize: 16, color: 'text.disabled' }} />
            )}
            <Typography
              variant="caption"
              sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'text.secondary' }}
            >
              {issue.key}
            </Typography>
          </Stack>

          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <IssueTypeBadge type={issue.type} />
            {canMove && (
              <Tooltip title="Move status">
                <IconButton
                  size="small"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuAnchor(e.currentTarget);
                  }}
                  aria-label={`Change status for ${issue.key}`}
                >
                  <SwapHorizOutlined sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        </Stack>

        <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.35 }}>
          {issue.title}
        </Typography>

        {issue.epicKey && (
          <Box>
            <Chip
              size="small"
              label={`${issue.epicKey} · ${issue.epicTitle ?? ''}`}
              sx={{
                maxWidth: '100%',
                height: 20,
                fontSize: '0.7rem',
                bgcolor: 'rgba(124, 58, 237, 0.1)',
                color: issue.epicColor || '#7C3AED',
              }}
            />
          </Box>
        )}

        <Stack
          direction="row"
          sx={{ justifyContent: 'space-between', alignItems: 'center', pt: 0.25 }}
        >
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <IssuePriorityChip priority={issue.priority} />
            {showStoryPoints && issue.storyPoints !== null && (
              <Chip size="small" label={`${issue.storyPoints} pts`} variant="outlined" />
            )}
          </Stack>
          {issue.assignee ? (
            <Tooltip title={issue.assignee.name}>
              <Avatar sx={{ width: 24, height: 24, fontSize: '0.72rem' }}>
                {issue.assignee.name.charAt(0).toUpperCase()}
              </Avatar>
            </Tooltip>
          ) : null}
        </Stack>
      </Stack>

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        onClick={(e) => e.stopPropagation()}
      >
        {workflowStatuses.map((s) => (
          <MenuItem
            key={s.id}
            selected={s.id === issue.statusId}
            onClick={() => {
              setMenuAnchor(null);
              if (s.id !== issue.statusId) {
                onQuickStatusChange(issue.id, s.id);
              }
            }}
          >
            {s.name}
          </MenuItem>
        ))}
      </Menu>
    </Paper>
  );
});

export const SortableBoardCard = memo(function SortableBoardCard(props: BoardCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.issue.id,
    disabled: !props.canMove,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <Box ref={setNodeRef} style={style}>
      <BoardCardContent
        {...props}
        dragCardProps={props.canMove ? { ...attributes, ...listeners } : undefined}
      />
    </Box>
  );
});
