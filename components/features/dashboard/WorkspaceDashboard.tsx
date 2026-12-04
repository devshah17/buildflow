'use client';

import { closestCenter, DndContext, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, rectSortingStrategy, SortableContext } from '@dnd-kit/sortable';
import TuneIcon from '@mui/icons-material/Tune';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useCallback, useState } from 'react';
import { DashboardWidgetItem } from '@/components/features/dashboard/DashboardWidgets';
import { SprintBoardShortcutCard } from '@/components/features/dashboard/SprintBoardShortcutCard';
import { WidgetCustomizerDialog } from '@/components/features/dashboard/WidgetCustomizerDialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import type { DashboardWidgetId } from '@/lib/config/constants';
import { useDndSensors } from '@/lib/hooks/useDndSensors';
import { useToast } from '@/lib/hooks/useToast';
import {
  useGetDashboardQuery,
  useGetProjectsQuery,
  useUpdateDashboardPreferencesMutation,
} from '@/store/api';

export function WorkspaceDashboard({ workspaceSlug }: { workspaceSlug: string }) {
  const [rangeOverride, setRangeOverride] = useState<
    '7d' | '14d' | '30d' | '90d' | 'custom' | null
  >(null);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [projectId, setProjectId] = useState('');
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const toast = useToast();
  const sensors = useDndSensors(8, false);
  const [updateDashboardPreferences] = useUpdateDashboardPreferencesMutation();

  const { data: projectsData } = useGetProjectsQuery({ workspaceId: workspaceSlug, limit: 100 });
  const { data, isLoading, isError, refetch } = useGetDashboardQuery({
    workspaceId: workspaceSlug,
    range: rangeOverride ?? '30d',
    ...(rangeOverride === 'custom' && customFrom ? { from: customFrom } : {}),
    ...(rangeOverride === 'custom' && customTo ? { to: customTo } : {}),
    ...(projectId ? { projectId } : {}),
  });

  const handleWidgetDragEnd = useCallback(
    async (event: DragEndEvent) => {
      if (!data) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const activeWidgets = data.preferences.widgets;
      const oldIdx = activeWidgets.indexOf(active.id as DashboardWidgetId);
      const newIdx = activeWidgets.indexOf(over.id as DashboardWidgetId);
      if (oldIdx < 0 || newIdx < 0) return;

      const nextOrder = arrayMove(activeWidgets, oldIdx, newIdx);
      try {
        await updateDashboardPreferences({
          workspaceId: workspaceSlug,
          widgets: nextOrder,
          defaultDateRange: data.preferences.defaultDateRange,
        }).unwrap();
        toast.success('Dashboard widget order saved');
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to save dashboard layout'));
      }
    },
    [data, toast, updateDashboardPreferences, workspaceSlug],
  );

  if (isLoading) {
    return <LoadingSkeleton variant="card" count={6} />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Dashboard unavailable"
        message="Unable to load workspace analytics."
        onRetry={() => void refetch()}
      />
    );
  }

  const activeRange = rangeOverride ?? data.preferences.defaultDateRange ?? '30d';
  const activeWidgets = data.preferences.widgets;
  const projects = projectsData?.items ?? [];

  return (
    <>
      <PageHeader
        title="Analytics Dashboard"
        subtitle="Real-time project health, issue distributions, team workload, and sprint velocity."
        actions={
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: 'wrap', alignItems: 'center', width: { xs: '100%', sm: 'auto' } }}
          >
            <TextField
              select
              size="small"
              label="Project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 150 }, flex: { xs: '1 1 100%', sm: '0 0 auto' } }}
            >
              <MenuItem value="">All projects</MenuItem>
              {projects.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.key} · {p.name}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              size="small"
              label="Range"
              value={activeRange}
              onChange={(e) =>
                setRangeOverride(
                  e.target.value as '7d' | '14d' | '30d' | '90d' | 'custom',
                )
              }
              sx={{ minWidth: { xs: '48%', sm: 130 }, flex: { xs: '1 1 130px', sm: '0 0 auto' } }}
            >
              <MenuItem value="7d">Last 7 days</MenuItem>
              <MenuItem value="14d">Last 14 days</MenuItem>
              <MenuItem value="30d">Last 30 days</MenuItem>
              <MenuItem value="90d">Last 90 days</MenuItem>
              <MenuItem value="custom">Custom</MenuItem>
            </TextField>

            {activeRange === 'custom' ? (
              <>
                <TextField
                  type="date"
                  size="small"
                  label="From"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  sx={{ flex: { xs: '1 1 130px', sm: '0 0 auto' } }}
                />
                <TextField
                  type="date"
                  size="small"
                  label="To"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  sx={{ flex: { xs: '1 1 130px', sm: '0 0 auto' } }}
                />
              </>
            ) : null}

            <Button
              variant="outlined"
              size="small"
              startIcon={<TuneIcon fontSize="small" />}
              onClick={() => setCustomizeOpen(true)}
              sx={{ flex: { xs: '1 1 auto', sm: '0 0 auto' } }}
            >
              Customize
            </Button>
          </Stack>
        }
      />

      <SprintBoardShortcutCard
        workspaceSlug={workspaceSlug}
        projects={projects}
        selectedProjectId={projectId}
        sprintProgress={data.charts.sprintProgress}
      />

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleWidgetDragEnd}
      >
        <SortableContext items={activeWidgets} strategy={rectSortingStrategy}>
          <Grid container spacing={2.5}>
            {activeWidgets.map((widgetId) => (
              <DashboardWidgetItem
                key={widgetId}
                widgetId={widgetId}
                data={data}
                workspaceSlug={workspaceSlug}
              />
            ))}
          </Grid>
        </SortableContext>
      </DndContext>

      {customizeOpen ? (
        <WidgetCustomizerDialog
          key={data.preferences.widgets.join(',')}
          open={customizeOpen}
          workspaceSlug={workspaceSlug}
          initialWidgets={data.preferences.widgets}
          initialRange={data.preferences.defaultDateRange}
          onClose={() => setCustomizeOpen(false)}
        />
      ) : null}
    </>
  );
}
