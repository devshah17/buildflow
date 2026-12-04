'use client';

import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import BookmarkBorderOutlined from '@mui/icons-material/BookmarkBorderOutlined';
import BugReportOutlined from '@mui/icons-material/BugReportOutlined';
import CheckBoxOutlined from '@mui/icons-material/CheckBoxOutlined';
import ElectricBoltOutlined from '@mui/icons-material/ElectricBoltOutlined';
import SubdirectoryArrowRightOutlined from '@mui/icons-material/SubdirectoryArrowRightOutlined';
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined';
import Chip from '@mui/material/Chip';
import type { IssuePriority, IssueType, StatusCategory } from '@/lib/config/constants';

export const ISSUE_TYPE_META: Record<
  IssueType,
  { label: string; color: string; bg: string }
> = {
  epic: { label: 'Epic', color: '#7C3AED', bg: 'rgba(124, 58, 237, 0.12)' },
  story: { label: 'Story', color: '#059669', bg: 'rgba(5, 150, 105, 0.12)' },
  task: { label: 'Task', color: '#2563EB', bg: 'rgba(37, 99, 235, 0.12)' },
  bug: { label: 'Bug', color: '#DC2626', bg: 'rgba(220, 38, 38, 0.12)' },
  subtask: { label: 'Subtask', color: '#0284C7', bg: 'rgba(2, 132, 199, 0.12)' },
  improvement: { label: 'Improvement', color: '#0D9488', bg: 'rgba(13, 148, 136, 0.12)' },
  feature_request: { label: 'Feature', color: '#D97706', bg: 'rgba(217, 119, 6, 0.12)' },
};

function renderTypeIcon(type: IssueType) {
  switch (type) {
    case 'epic':
      return <ElectricBoltOutlined sx={{ fontSize: 15 }} />;
    case 'story':
      return <BookmarkBorderOutlined sx={{ fontSize: 15 }} />;
    case 'bug':
      return <BugReportOutlined sx={{ fontSize: 15 }} />;
    case 'subtask':
      return <SubdirectoryArrowRightOutlined sx={{ fontSize: 15 }} />;
    case 'improvement':
      return <TrendingUpOutlined sx={{ fontSize: 15 }} />;
    case 'feature_request':
      return <AutoAwesomeOutlined sx={{ fontSize: 15 }} />;
    case 'task':
    default:
      return <CheckBoxOutlined sx={{ fontSize: 15 }} />;
  }
}

export function IssueTypeBadge({
  type,
  size = 'small',
}: {
  type: IssueType;
  size?: 'small' | 'medium';
}) {
  const meta = ISSUE_TYPE_META[type] ?? ISSUE_TYPE_META.task;
  return (
    <Chip
      size={size}
      icon={renderTypeIcon(type)}
      label={meta.label}
      sx={{
        fontWeight: 600,
        color: meta.color,
        bgcolor: meta.bg,
        borderColor: 'transparent',
        '& .MuiChip-icon': { color: meta.color },
      }}
    />
  );
}

export const PRIORITY_META: Record<
  IssuePriority,
  { label: string; color: 'default' | 'info' | 'warning' | 'error' }
> = {
  lowest: { label: 'Lowest', color: 'default' },
  low: { label: 'Low', color: 'info' },
  medium: { label: 'Medium', color: 'default' },
  high: { label: 'High', color: 'warning' },
  critical: { label: 'Critical', color: 'error' },
};

export function IssuePriorityChip({ priority }: { priority: IssuePriority }) {
  const meta = PRIORITY_META[priority] ?? PRIORITY_META.medium;
  return <Chip size="small" variant="outlined" color={meta.color} label={meta.label} />;
}

export const STATUS_CATEGORY_COLOR: Record<StatusCategory, 'default' | 'primary' | 'success'> = {
  todo: 'default',
  in_progress: 'primary',
  done: 'success',
};
