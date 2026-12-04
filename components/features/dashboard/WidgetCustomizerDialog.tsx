'use client';

import { closestCenter, DndContext, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { memo, useCallback, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  type DashboardDateRange,
  type DashboardWidgetId,
} from '@/lib/config/constants';
import { useDndSensors } from '@/lib/hooks/useDndSensors';
import { useToast } from '@/lib/hooks/useToast';
import { useUpdateDashboardPreferencesMutation } from '@/store/api';

export const WIDGET_LABELS: Record<DashboardWidgetId, string> = {
  summary_metrics: 'Summary Metrics',
  issues_by_status: 'Issues by Status',
  issues_by_priority: 'Issues by Priority',
  issues_by_type: 'Issues by Type',
  project_progress: 'Project Progress',
  weekly_velocity: 'Weekly Created vs Completed',
  team_workload: 'Team Workload & Performance',
  sprint_progress: 'Sprint Progress',
  my_issues: 'Recently Updated Issues',
  upcoming_deadlines: 'Upcoming Deadlines',
  activity_feed: 'Workspace Activity Feed',
};

const SortableCustomizerRow = memo(function SortableCustomizerRow({
  widgetId,
  index,
  total,
  checked,
  onToggle,
  onMove,
}: {
  widgetId: DashboardWidgetId;
  index: number;
  total: number;
  checked: boolean;
  onToggle: (w: DashboardWidgetId) => void;
  onMove: (idx: number, dir: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: widgetId,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  return (
    <ListItem
      ref={setNodeRef}
      style={style}
      secondaryAction={
        <Stack direction="row" spacing={0.5}>
          <IconButton
            size="small"
            disabled={index === 0}
            onClick={() => onMove(index, -1)}
            aria-label={`Move ${WIDGET_LABELS[widgetId]} up`}
          >
            <ArrowUpwardIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            disabled={index === total - 1}
            onClick={() => onMove(index, 1)}
            aria-label={`Move ${WIDGET_LABELS[widgetId]} down`}
          >
            <ArrowDownwardIcon fontSize="small" />
          </IconButton>
        </Stack>
      }
    >
      <Box
        component="span"
        {...attributes}
        {...listeners}
        sx={{
          display: 'inline-flex',
          mr: 1,
          color: 'text.secondary',
          cursor: 'grab',
          '&:active': { cursor: 'grabbing' },
        }}
        aria-label={`Drag ${WIDGET_LABELS[widgetId]}`}
      >
        <DragIndicatorIcon fontSize="small" />
      </Box>
      <FormControlLabel
        control={
          <Checkbox size="small" checked={checked} onChange={() => onToggle(widgetId)} />
        }
        label={WIDGET_LABELS[widgetId]}
      />
    </ListItem>
  );
});

export const WidgetCustomizerDialog = memo(function WidgetCustomizerDialog({
  open,
  workspaceSlug,
  initialWidgets,
  initialRange,
  onClose,
}: {
  open: boolean;
  workspaceSlug: string;
  initialWidgets: DashboardWidgetId[];
  initialRange: DashboardDateRange;
  onClose: () => void;
}) {
  const toast = useToast();
  const [updatePreferences, { isLoading }] = useUpdateDashboardPreferencesMutation();
  const sensors = useDndSensors(5, false);

  const [orderedWidgets, setOrderedWidgets] = useState<DashboardWidgetId[]>(() => {
    const missing = DEFAULT_DASHBOARD_WIDGETS.filter((w) => !initialWidgets.includes(w));
    return [...initialWidgets, ...missing];
  });
  const [enabledSet, setEnabledSet] = useState<Set<DashboardWidgetId>>(
    () => new Set(initialWidgets),
  );
  const [defaultRange, setDefaultRange] = useState<DashboardDateRange>(initialRange);

  const toggleWidget = useCallback((widget: DashboardWidgetId) => {
    setEnabledSet((prev) => {
      const next = new Set(prev);
      if (next.has(widget)) {
        if (next.size > 1) next.delete(widget);
      } else {
        next.add(widget);
      }
      return next;
    });
  }, []);

  const moveWidget = useCallback((index: number, direction: -1 | 1) => {
    setOrderedWidgets((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      return arrayMove(prev, index, target);
    });
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setOrderedWidgets((prev) => {
      const oldIdx = prev.indexOf(active.id as DashboardWidgetId);
      const newIdx = prev.indexOf(over.id as DashboardWidgetId);
      if (oldIdx < 0 || newIdx < 0) return prev;
      return arrayMove(prev, oldIdx, newIdx);
    });
  }, []);

  const handleSave = async () => {
    const visibleWidgets = orderedWidgets.filter((w) => enabledSet.has(w));
    try {
      await updatePreferences({
        workspaceId: workspaceSlug,
        widgets: visibleWidgets,
        defaultDateRange: defaultRange,
      }).unwrap();
      toast.success('Dashboard preferences saved');
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to save dashboard preferences'));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Customize Dashboard Widgets</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            select
            label="Default Date Range"
            value={defaultRange}
            onChange={(e) => setDefaultRange(e.target.value as DashboardDateRange)}
            fullWidth
          >
            <MenuItem value="7d">Last 7 days</MenuItem>
            <MenuItem value="14d">Last 14 days</MenuItem>
            <MenuItem value="30d">Last 30 days</MenuItem>
            <MenuItem value="90d">Last 90 days</MenuItem>
          </TextField>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={orderedWidgets} strategy={verticalListSortingStrategy}>
              <List dense>
                {orderedWidgets.map((widgetId, index) => (
                  <SortableCustomizerRow
                    key={widgetId}
                    widgetId={widgetId}
                    index={index}
                    total={orderedWidgets.length}
                    checked={enabledSet.has(widgetId)}
                    onToggle={toggleWidget}
                    onMove={moveWidget}
                  />
                ))}
              </List>
            </SortableContext>
          </DndContext>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>
        <Button variant="contained" disabled={isLoading} onClick={handleSave}>
          {isLoading ? 'Saving...' : 'Save layout'}
        </Button>
      </DialogActions>
    </Dialog>
  );
});
