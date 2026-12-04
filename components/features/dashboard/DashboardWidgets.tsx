'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import MuiTooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { memo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WIDGET_LABELS } from '@/components/features/dashboard/WidgetCustomizerDialog';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { PriorityBadge } from '@/components/ui/PriorityBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { DashboardWidgetId } from '@/lib/config/constants';
import type { DashboardDto } from '@/store/api';
import { PRIORITY_COLORS, STATUS_COLORS } from '@/theme/palette';

const WIDGET_GRID_SIZES: Record<DashboardWidgetId, { xs: number; sm?: number; md?: number; lg?: number }> = {
  summary_metrics: { xs: 12 },
  issues_by_status: { xs: 12, sm: 6, lg: 4 },
  issues_by_priority: { xs: 12, sm: 6, lg: 4 },
  issues_by_type: { xs: 12, sm: 12, lg: 4 },
  weekly_velocity: { xs: 12, lg: 7 },
  project_progress: { xs: 12, lg: 5 },
  team_workload: { xs: 12, lg: 6 },
  sprint_progress: { xs: 12, lg: 6 },
  my_issues: { xs: 12, lg: 6 },
  upcoming_deadlines: { xs: 12, lg: 6 },
  activity_feed: { xs: 12 },
};

const SortableDashboardGridCell = memo(function SortableDashboardGridCell({
  widgetId,
  children,
}: {
  widgetId: DashboardWidgetId;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: widgetId,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Grid
      ref={setNodeRef}
      style={style}
      size={WIDGET_GRID_SIZES[widgetId]}
      sx={{ position: 'relative' }}
    >
      <MuiTooltip title={`Drag to reorder ${WIDGET_LABELS[widgetId]}`}>
        <IconButton
          size="small"
          {...attributes}
          {...listeners}
          aria-label={`Drag widget ${WIDGET_LABELS[widgetId]}`}
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            zIndex: 2,
            color: 'text.disabled',
            cursor: 'grab',
            '&:hover': { color: 'text.primary' },
            '&:active': { cursor: 'grabbing' },
          }}
        >
          <DragIndicatorIcon fontSize="small" />
        </IconButton>
      </MuiTooltip>
      {children}
    </Grid>
  );
});

export const DashboardWidgetItem = memo(function DashboardWidgetItem({
  widgetId,
  data,
  workspaceSlug,
}: {
  widgetId: DashboardWidgetId;
  data: DashboardDto;
  workspaceSlug: string;
}) {
  const renderBody = () => {
    switch (widgetId) {
      case 'summary_metrics': {
        const kpis = [
          { label: 'Total Projects', value: data.summary.totalProjects },
          { label: 'Active Projects', value: data.summary.activeProjects },
          { label: 'Completed Projects', value: data.summary.completedProjects },
          { label: 'Total Issues', value: data.summary.totalIssues },
          { label: 'Open Issues', value: data.summary.openIssues },
          { label: 'In Progress', value: data.summary.inProgressIssues },
          { label: 'Overdue Issues', value: data.summary.overdueIssues },
          { label: 'Assigned to Me', value: data.summary.assignedToMe },
          { label: 'Created by Me', value: data.summary.createdByMe },
        ];
        return (
          <Grid container spacing={2}>
            {kpis.map((kpi) => (
              <Grid key={kpi.label} size={{ xs: 6, sm: 4, md: 2.4 }}>
                <AppCard>
                  <Typography variant="caption" color="text.secondary">
                    {kpi.label}
                  </Typography>
                  <Typography variant="h4" sx={{ mt: 0.5 }}>
                    {kpi.value}
                  </Typography>
                </AppCard>
              </Grid>
            ))}
          </Grid>
        );
      }
      case 'issues_by_status':
        return (
          <AppCard title="Issues by Status">
            {data.charts.issuesByStatus.length === 0 ? (
              <EmptyState title="No issues yet" />
            ) : (
              <Box sx={{ width: '100%', height: 240 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={data.charts.issuesByStatus}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={50}
                      outerRadius={80}
                    >
                      {data.charts.issuesByStatus.map((entry) => {
                        const cat =
                          entry.category === 'done'
                            ? STATUS_COLORS.done.main
                            : entry.category === 'in_progress'
                              ? STATUS_COLORS.in_progress.main
                              : STATUS_COLORS.todo.main;
                        return <Cell key={entry.name} fill={cat} />;
                      })}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            )}
          </AppCard>
        );
      case 'issues_by_priority':
        return (
          <AppCard title="Issues by Priority">
            <Box sx={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={data.charts.issuesByPriority}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="priority" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count">
                    {data.charts.issuesByPriority.map((entry) => (
                      <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </AppCard>
        );
      case 'issues_by_type':
        return (
          <AppCard title="Issues by Type">
            <Box sx={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={data.charts.issuesByType}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="type" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4F46E5" />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </AppCard>
        );
      case 'weekly_velocity':
        return (
          <AppCard title="Weekly Issue Creation vs Completion">
            <Box sx={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <LineChart data={data.charts.weeklyCreatedVsCompleted}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="week" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="created" stroke="#2563EB" strokeWidth={2} />
                  <Line type="monotone" dataKey="completed" stroke="#16A34A" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </AppCard>
        );
      case 'project_progress':
        return (
          <AppCard title="Project Progress">
            {data.charts.projectProgress.length === 0 ? (
              <EmptyState
                title="No projects yet"
                action={
                  <Button
                    component={Link}
                    href={`/${workspaceSlug}/projects`}
                    size="small"
                    variant="contained"
                  >
                    Create project
                  </Button>
                }
              />
            ) : (
              <Stack spacing={2}>
                {data.charts.projectProgress.map((proj) => (
                  <Box key={proj.id}>
                    <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {proj.key} · {proj.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {proj.done}/{proj.total} ({proj.completionPercentage}%)
                      </Typography>
                    </Stack>
                    <LinearProgress variant="determinate" value={proj.completionPercentage} />
                  </Box>
                ))}
              </Stack>
            )}
          </AppCard>
        );
      case 'team_workload':
        return (
          <AppCard title="Team Workload & Performance">
            {data.charts.teamPerformance.length === 0 ? (
              <EmptyState title="No assigned issues yet" />
            ) : (
              <Box sx={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <BarChart data={data.charts.teamPerformance}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="inProgress" stackId="a" fill="#2563EB" name="In Progress" />
                    <Bar dataKey="completed" stackId="a" fill="#16A34A" name="Completed" />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            )}
          </AppCard>
        );
      case 'sprint_progress':
        return (
          <AppCard title="Sprint Progress">
            {data.charts.sprintProgress.length === 0 ? (
              <EmptyState title="No active or completed sprints" />
            ) : (
              <Stack spacing={1.5}>
                {data.charts.sprintProgress.map((sprint) => (
                  <Box key={sprint.id}>
                    <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {sprint.projectKey} · {sprint.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {sprint.doneIssues}/{sprint.totalIssues} issues ({sprint.completionPercentage}%)
                      </Typography>
                    </Stack>
                    <LinearProgress variant="determinate" value={sprint.completionPercentage} />
                  </Box>
                ))}
              </Stack>
            )}
          </AppCard>
        );
      case 'my_issues':
        return (
          <AppCard title="Recently Updated Issues" noPadding>
            {data.recentlyUpdatedIssues.length === 0 ? (
              <Box sx={{ p: 2 }}>
                <EmptyState title="No recent issues" />
              </Box>
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Key</TableCell>
                      <TableCell>Title</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Priority</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.recentlyUpdatedIssues.map((issue) => (
                      <TableRow key={issue.id}>
                        <TableCell sx={{ whiteSpace: 'nowrap', fontFamily: 'monospace', fontWeight: 600 }}>
                          {issue.key}
                        </TableCell>
                        <TableCell sx={{ minWidth: 160 }}>{issue.title}</TableCell>
                        <TableCell>
                          <StatusBadge label={issue.statusName} category={issue.statusCategory} />
                        </TableCell>
                        <TableCell>
                          <PriorityBadge priority={issue.priority} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </AppCard>
        );
      case 'upcoming_deadlines':
        return (
          <AppCard title="Upcoming Deadlines" noPadding>
            {data.upcomingDeadlines.length === 0 ? (
              <Box sx={{ p: 2 }}>
                <EmptyState title="No upcoming due dates" />
              </Box>
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Issue</TableCell>
                      <TableCell>Priority</TableCell>
                      <TableCell>Due Date</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.upcomingDeadlines.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell sx={{ minWidth: 170 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {item.key}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {item.title}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <PriorityBadge priority={item.priority} />
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          <Chip
                            size="small"
                            label={new Date(item.dueDate).toLocaleDateString()}
                            color={item.isOverdue ? 'error' : 'default'}
                            variant="outlined"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </AppCard>
        );
      case 'activity_feed':
        return (
          <AppCard title="Workspace Activity Feed">
            {data.activityFeed.length === 0 ? (
              <EmptyState title="No recent activity" />
            ) : (
              <List dense>
                {data.activityFeed.map((log) => (
                  <ListItem key={log.id} divider>
                    <ListItemText
                      primary={`${log.actor?.name ?? 'System'} · ${log.action}`}
                      secondary={`${log.entityType} (${log.entityId}) · ${new Date(log.createdAt).toLocaleString()}`}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </AppCard>
        );
    }
  };

  return (
    <SortableDashboardGridCell widgetId={widgetId}>
      {renderBody()}
    </SortableDashboardGridCell>
  );
});
