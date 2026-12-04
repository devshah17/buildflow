import * as React from 'react';
import Chip from '@mui/material/Chip';
import type { StatusCategory } from '@/lib/config/constants';
import { STATUS_COLORS } from '@/theme/palette';

export interface StatusBadgeProps {
  label: string;
  category: StatusCategory;
  size?: 'small' | 'medium';
}

const CATEGORY_TO_TEXT: Record<StatusCategory, string> = {
  todo: STATUS_COLORS.todo.main,
  in_progress: STATUS_COLORS.in_progress.main,
  done: STATUS_COLORS.done.main,
};

/**
 * Displays a workflow status pill colored by status category.
 */
export function StatusBadge({ label, category, size = 'small' }: StatusBadgeProps) {
  const accent = CATEGORY_TO_TEXT[category];

  return (
    <Chip
      size={size}
      label={label}
      variant="outlined"
      sx={{
        borderColor: accent,
        color: accent,
        fontWeight: 600,
      }}
    />
  );
}
