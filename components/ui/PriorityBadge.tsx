import * as React from 'react';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DragHandleIcon from '@mui/icons-material/DragHandle';
import KeyboardDoubleArrowUpIcon from '@mui/icons-material/KeyboardDoubleArrowUp';
import PriorityHighIcon from '@mui/icons-material/PriorityHigh';
import Chip from '@mui/material/Chip';
import type { IssuePriority } from '@/lib/config/constants';
import { PRIORITY_COLORS } from '@/theme/palette';

export interface PriorityBadgeProps {
  priority: IssuePriority;
  size?: 'small' | 'medium';
}

const PRIORITY_META: Record<IssuePriority, { label: string; icon: React.ReactElement }> = {
  lowest: { label: 'Lowest', icon: <ArrowDownwardIcon fontSize="inherit" /> },
  low: { label: 'Low', icon: <ArrowDownwardIcon fontSize="inherit" /> },
  medium: { label: 'Medium', icon: <DragHandleIcon fontSize="inherit" /> },
  high: { label: 'High', icon: <ArrowUpwardIcon fontSize="inherit" /> },
  critical: { label: 'Critical', icon: <KeyboardDoubleArrowUpIcon fontSize="inherit" /> },
};

/**
 * Displays an issue priority badge with consistent color and directional indicator.
 */
export function PriorityBadge({ priority, size = 'small' }: PriorityBadgeProps) {
  const meta = PRIORITY_META[priority] ?? {
    label: priority,
    icon: <PriorityHighIcon fontSize="inherit" />,
  };
  const color = PRIORITY_COLORS[priority];

  return (
    <Chip
      size={size}
      icon={meta.icon}
      label={meta.label}
      variant="outlined"
      sx={{
        borderColor: color,
        color,
        '& .MuiChip-icon': { color },
      }}
    />
  );
}
