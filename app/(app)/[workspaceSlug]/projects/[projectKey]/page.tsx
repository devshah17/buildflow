'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import PlaylistAddCheckOutlinedIcon from '@mui/icons-material/PlaylistAddCheckOutlined';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import PersonAddOutlinedIcon from '@mui/icons-material/PersonAddOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { WorkflowStagesDialog } from '@/components/features/boards/WorkflowStagesDialog';
import { PermissionOverridesDialog } from '@/components/features/rbac/PermissionOverridesDialog';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { AppCard } from '@/components/ui/AppCard';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { ISSUE_TYPES, type IssueType } from '@/lib/config/constants';
import { usePermissions } from '@/lib/hooks/usePermissions';
import type { ProjectStatus } from '@/models/Project';
import { useAppDispatch } from '@/store';
import {
  useAddProjectMemberMutation,
  useArchiveProjectMutation,
  useCloneProjectMutation,
  useDeleteProjectMutation,
  useGetProjectActivityQuery,
  useGetProjectDetailsQuery,
  useGetProjectMembersQuery,
  useRemoveProjectMemberMutation,
  useUpdateProjectMemberMutation,
  useUpdateProjectMutation,
  type ProjectDetailDto,
  type ProjectMemberDto,
} from '@/store/api/projectApi';
import {
  useGetWorkspaceMembersQuery,
  useGetWorkspaceRolesQuery,
  type WorkspaceMemberDto,
} from '@/store/api/workspaceApi';
import { enqueueToast } from '@/store/slices/uiSlice';

function ProjectEditForm({
  workspaceSlug,
  project,
  workspaceMembers,
}: {
  workspaceSlug: string;
  project: ProjectDetailDto;
  workspaceMembers: WorkspaceMemberDto[];
}) {
  const dispatch = useAppDispatch();
  const [updateProject, { isLoading: saving }] = useUpdateProjectMutation();

  const [name, setName] = React.useState(project.name);
  const [description, setDescription] = React.useState(project.description ?? '');
  const [leadId, setLeadId] = React.useState(project.lead?.id ?? '');
  const [status, setStatus] = React.useState<ProjectStatus>(project.status);
  const [visibility, setVisibility] = React.useState(project.visibility);
  const [category, setCategory] = React.useState(project.category);
  const [startDate, setStartDate] = React.useState(
    project.startDate ? project.startDate.slice(0, 10) : '',
  );
  const [endDate, setEndDate] = React.useState(
    project.endDate ? project.endDate.slice(0, 10) : '',
  );
  const [defaultIssueType, setDefaultIssueType] = React.useState<IssueType>(
    project.settings.defaultIssueType,
  );
  const [defaultBoardType, setDefaultBoardType] = React.useState<'kanban' | 'scrum'>(
    project.settings.defaultBoardType,
  );
  const [allowTimeTracking, setAllowTimeTracking] = React.useState(
    project.settings.allowTimeTracking,
  );

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateProject({
        workspaceId: workspaceSlug,
        projectId: project.id,
        body: {
          name: name.trim(),
          description: description.trim(),
          ...(leadId ? { leadId } : {}),
          status,
          visibility,
          category,
          startDate: startDate || null,
          endDate: endDate || null,
          settings: {
            defaultIssueType,
            defaultBoardType,
            allowTimeTracking,
          },
        },
      }).unwrap();
      dispatch(enqueueToast({ message: 'Project updated', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to update project'),
          severity: 'error',
        }),
      );
    }
  };

  return (
    <AppCard title="Project Settings" subtitle={`Project Key: ${project.key}`}>
      <form onSubmit={handleSave}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Project name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              fullWidth
            />
            <TextField
              select
              label="Project lead"
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
              fullWidth
            >
              {workspaceMembers.map((m) => (
                <MenuItem key={m.userId} value={m.userId}>
                  {m.user?.name ?? m.userId}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <TextField
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            multiline
            rows={3}
            fullWidth
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              fullWidth
            >
              <MenuItem value="planned">Planned</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="on_hold">On Hold</MenuItem>
              <MenuItem value="completed">Completed</MenuItem>
              <MenuItem value="archived">Archived</MenuItem>
            </TextField>
            <TextField
              select
              label="Visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'workspace' | 'private')}
              fullWidth
            >
              <MenuItem value="workspace">Workspace</MenuItem>
              <MenuItem value="private">Private</MenuItem>
            </TextField>
            <TextField
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              fullWidth
            />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              type="date"
              label="Start date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              fullWidth
            />
            <TextField
              type="date"
              label="End date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              fullWidth
            />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: 'center' }}>
            <TextField
              select
              label="Default issue type"
              value={defaultIssueType}
              onChange={(e) => setDefaultIssueType(e.target.value as IssueType)}
              fullWidth
            >
              {ISSUE_TYPES.map((t) => (
                <MenuItem key={t} value={t}>
                  {t.replace('_', ' ')}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Default board type"
              value={defaultBoardType}
              onChange={(e) => setDefaultBoardType(e.target.value as 'kanban' | 'scrum')}
              fullWidth
            >
              <MenuItem value="kanban">Kanban</MenuItem>
              <MenuItem value="scrum">Scrum</MenuItem>
            </TextField>
            <FormControlLabel
              control={
                <Switch
                  checked={allowTimeTracking}
                  onChange={(e) => setAllowTimeTracking(e.target.checked)}
                />
              }
              label="Allow time tracking"
              sx={{ minWidth: 200 }}
            />
          </Stack>
          <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : 'Save project'}
            </Button>
          </Stack>
        </Stack>
      </form>
    </AppCard>
  );
}

function ProjectDetailContent() {
  const { workspaceSlug, projectKey } = useParams<{ workspaceSlug: string; projectKey: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();

  const [tab, setTab] = React.useState(0);
  const [addMemberOpen, setAddMemberOpen] = React.useState(false);
  const [newUserId, setNewUserId] = React.useState('');
  const [newRoleKey, setNewRoleKey] = React.useState('developer');
  const [overrideTarget, setOverrideTarget] = React.useState<ProjectMemberDto | null>(null);
  const [cloneOpen, setCloneOpen] = React.useState(false);
  const [cloneName, setCloneName] = React.useState('');
  const [cloneKey, setCloneKey] = React.useState('');
  const [cloneIncludeMembers, setCloneIncludeMembers] = React.useState(true);
  const [archiveOpen, setArchiveOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [stagesOpen, setStagesOpen] = React.useState(false);

  const { data: project, isLoading, isError, refetch } = useGetProjectDetailsQuery({
    workspaceId: workspaceSlug,
    projectId: projectKey,
  });
  const { data: projectMembers = [] } = useGetProjectMembersQuery({
    workspaceId: workspaceSlug,
    projectId: projectKey,
  });
  const { data: activityData } = useGetProjectActivityQuery({
    workspaceId: workspaceSlug,
    projectId: projectKey,
  });
  const { data: wsMembersData } = useGetWorkspaceMembersQuery({
    workspaceId: workspaceSlug,
    limit: 100,
  });
  const { data: roles = [] } = useGetWorkspaceRolesQuery(workspaceSlug);

  const [addMember, { isLoading: addingMember }] = useAddProjectMemberMutation();
  const [updateMember, { isLoading: updatingMember }] = useUpdateProjectMemberMutation();
  const [removeMember] = useRemoveProjectMemberMutation();
  const [cloneProject, { isLoading: cloning }] = useCloneProjectMutation();
  const [archiveProject, { isLoading: archiving }] = useArchiveProjectMutation();
  const [deleteProject, { isLoading: deleting }] = useDeleteProjectMutation();

  const { can } = usePermissions(project?.permissions);

  const handleAddMember = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!project || !newUserId) return;
    try {
      await addMember({
        workspaceId: workspaceSlug,
        projectId: project.id,
        userId: newUserId,
        roleKey: newRoleKey,
      }).unwrap();
      setAddMemberOpen(false);
      setNewUserId('');
      dispatch(enqueueToast({ message: 'Member added to project', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to add member'),
          severity: 'error',
        }),
      );
    }
  };

  const handleClone = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!project) return;
    try {
      const cloned = await cloneProject({
        workspaceId: workspaceSlug,
        projectId: project.id,
        name: cloneName.trim(),
        key: cloneKey.toUpperCase().trim(),
        includeMembers: cloneIncludeMembers,
      }).unwrap();
      setCloneOpen(false);
      dispatch(enqueueToast({ message: `Cloned project as ${cloned.key}`, severity: 'success' }));
      router.push(`/${workspaceSlug}/projects/${cloned.key}`);
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to clone project'),
          severity: 'error',
        }),
      );
    }
  };

  const handleArchive = async () => {
    if (!project) return;
    try {
      await archiveProject({ workspaceId: workspaceSlug, projectId: project.id }).unwrap();
      setArchiveOpen(false);
      dispatch(enqueueToast({ message: 'Project archived', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to archive project'),
          severity: 'error',
        }),
      );
    }
  };

  const handleDeleteProject = async () => {
    if (!project) return;
    try {
      await deleteProject({ workspaceId: workspaceSlug, projectId: project.id }).unwrap();
      setDeleteOpen(false);
      dispatch(enqueueToast({ message: 'Project deleted', severity: 'success' }));
      router.push(`/${workspaceSlug}/projects`);
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to delete project'),
          severity: 'error',
        }),
      );
    }
  };

  const existingMemberIds = new Set(projectMembers.map((m) => m.userId));
  const availableUsers = (wsMembersData?.items ?? []).filter(
    (m) => !existingMemberIds.has(m.userId),
  );

  return (
    <WorkspaceShell
      workspaceSlug={workspaceSlug}
      breadcrumbs={[
        { label: workspaceSlug, href: `/${workspaceSlug}` },
        { label: 'Projects', href: `/${workspaceSlug}/projects` },
        { label: project?.key ?? projectKey },
      ]}
    >
      {isLoading ? (
        <LoadingSkeleton variant="detail" />
      ) : isError || !project ? (
        <ErrorState
          title="Project not found"
          message="Could not load project details."
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <PageHeader
            title={`${project.key} · ${project.name}`}
            subtitle={project.description || 'Project workspace overview, workflow, and permissions.'}
            actions={
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                <Button
                  component={Link}
                  href={`/${workspaceSlug}/projects/${project.key}/board`}
                  variant="contained"
                  size="small"
                  startIcon={<ViewKanbanOutlinedIcon fontSize="small" />}
                >
                  Board
                </Button>
                <Button
                  component={Link}
                  href={`/${workspaceSlug}/projects/${project.key}/backlog`}
                  variant="outlined"
                  size="small"
                  startIcon={<PlaylistAddCheckOutlinedIcon fontSize="small" />}
                >
                  Backlog & Sprints
                </Button>
                <Button
                  component={Link}
                  href={`/${workspaceSlug}/projects/${project.key}/issues`}
                  variant="outlined"
                  size="small"
                  startIcon={<AssignmentOutlinedIcon fontSize="small" />}
                >
                  Issues
                </Button>
                <PermissionGate permissions={project.permissions} require="projects:create">
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<ContentCopyOutlinedIcon fontSize="small" />}
                    onClick={() => {
                      setCloneName(`${project.name} Copy`);
                      setCloneKey(`${project.key.slice(0, 7)}2`);
                      setCloneOpen(true);
                    }}
                  >
                    Clone
                  </Button>
                </PermissionGate>
                {project.status !== 'archived' ? (
                  <PermissionGate permissions={project.permissions} require="projects:manage">
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<ArchiveOutlinedIcon fontSize="small" />}
                      onClick={() => setArchiveOpen(true)}
                    >
                      Archive
                    </Button>
                  </PermissionGate>
                ) : null}
                <PermissionGate permissions={project.permissions} require="projects:delete">
                  <Button
                    color="error"
                    variant="outlined"
                    size="small"
                    onClick={() => setDeleteOpen(true)}
                  >
                    Delete
                  </Button>
                </PermissionGate>
              </Stack>
            }
          />

          <Tabs
            value={tab}
            onChange={(_e, next) => setTab(next)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ mb: 2.5, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label="Overview" />
            <Tab label={`Members (${projectMembers.length})`} />
            <Tab label="Workflow & Boards" />
            <Tab label="Activity" />
            {can('projects:manage') ? <Tab label="Settings" /> : null}
          </Tabs>

          {tab === 0 ? (
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, md: 6 }}>
                <AppCard title="Completion & Issue Breakdown">
                  <Stack spacing={2}>
                    <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                      <Typography variant="body2">Completion</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {project.progress.completionPercentage}%
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={project.progress.completionPercentage}
                    />
                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                      <Chip label={`Total: ${project.progress.totalIssues}`} size="small" />
                      <Chip label={`To Do: ${project.progress.todoIssues}`} size="small" />
                      <Chip
                        label={`In Progress: ${project.progress.inProgressIssues}`}
                        size="small"
                      />
                      <Chip label={`Done: ${project.progress.doneIssues}`} size="small" />
                      <Chip
                        label={`Overdue: ${project.progress.overdueIssues}`}
                        size="small"
                        color={project.progress.overdueIssues > 0 ? 'error' : 'default'}
                      />
                    </Stack>
                  </Stack>
                </AppCard>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <AppCard title="Project Metadata">
                  <Stack spacing={1.25}>
                    <Typography variant="body2">
                      <strong>Lead:</strong> {project.lead?.name ?? 'Unassigned'}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Status:</strong> {project.status}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Visibility:</strong> {project.visibility}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Timeline:</strong>{' '}
                      {project.startDate ? new Date(project.startDate).toLocaleDateString() : '—'} to{' '}
                      {project.endDate ? new Date(project.endDate).toLocaleDateString() : '—'}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Issue Counter:</strong> {project.key}-{project.issueCounter}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Your Project Role:</strong> {project.roleKey}
                    </Typography>
                  </Stack>
                </AppCard>
              </Grid>
            </Grid>
          ) : null}

          {tab === 1 ? (
            <AppCard
              title="Project Members"
              action={
                can('projects:members:manage') ? (
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<PersonAddOutlinedIcon fontSize="small" />}
                    onClick={() => setAddMemberOpen(true)}
                  >
                    Add member
                  </Button>
                ) : null
              }
              noPadding
            >
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>User</TableCell>
                    <TableCell>Role</TableCell>
                    {can('projects:members:manage') ? (
                      <TableCell align="right">Actions</TableCell>
                    ) : null}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {projectMembers.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {member.user?.name ?? member.userId}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {member.user?.email}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {can('projects:members:manage') ? (
                          <TextField
                            select
                            size="small"
                            value={member.roleKey}
                            sx={{ minWidth: { xs: 140, sm: 170 } }}
                            onChange={(e) =>
                              void updateMember({
                                workspaceId: workspaceSlug,
                                projectId: project.id,
                                memberId: member.id,
                                body: { roleKey: e.target.value },
                              })
                            }
                          >
                            {roles.map((r) => (
                              <MenuItem key={r.id} value={r.key}>
                                {r.name}
                              </MenuItem>
                            ))}
                          </TextField>
                        ) : (
                          <Chip label={member.roleName} size="small" />
                        )}
                      </TableCell>
                      {can('projects:members:manage') ? (
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Tooltip title="Permission overrides">
                            <IconButton
                              size="small"
                              aria-label="Project member overrides"
                              onClick={() => setOverrideTarget(member)}
                            >
                              <SecurityOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Remove member">
                            <IconButton
                              size="small"
                              color="error"
                              aria-label="Remove project member"
                              onClick={() =>
                                void removeMember({
                                  workspaceId: workspaceSlug,
                                  projectId: project.id,
                                  memberId: member.id,
                                })
                              }
                            >
                              <DeleteOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            </AppCard>
          ) : null}

          {tab === 2 ? (
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, md: 6 }}>
                <AppCard
                  title={project.workflow?.name ?? 'Default Workflow'}
                  subtitle="Database-backed statuses configured for this project"
                  action={
                    can('workflows:manage') ? (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setStagesOpen(true)}
                      >
                        Manage Stages
                      </Button>
                    ) : undefined
                  }
                >
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {(project.workflow?.statuses ?? []).map((s) => (
                      <StatusBadge key={s.id} label={s.name} category={s.category} />
                    ))}
                  </Stack>
                </AppCard>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <AppCard title="Configured Boards">
                  <Stack spacing={1.5}>
                    {project.boards.map((board) => (
                      <AppCard
                        key={board.id}
                        title={board.name}
                        subtitle={`Type: ${board.type}`}
                        action={
                          <Button
                            component={Link}
                            href={`/${workspaceSlug}/projects/${project.key}/board`}
                            size="small"
                            variant="outlined"
                          >
                            Open Board
                          </Button>
                        }
                      >
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                          {board.columns.map((col) => (
                            <Chip key={col.id} label={col.name} size="small" variant="outlined" />
                          ))}
                        </Stack>
                      </AppCard>
                    ))}
                  </Stack>
                </AppCard>
              </Grid>
            </Grid>
          ) : null}

          {tab === 3 ? (
            <AppCard title="Project Activity">
              {(activityData?.items ?? []).length === 0 ? (
                <EmptyState title="No project activity yet" />
              ) : (
                <List dense>
                  {(activityData?.items ?? []).map((item) => (
                    <ListItem key={item.id} divider>
                      <ListItemText
                        primary={`${item.actor?.name ?? 'System'} · ${item.action}`}
                        secondary={new Date(item.createdAt).toLocaleString()}
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </AppCard>
          ) : null}

          {tab === 4 && can('projects:manage') ? (
            <ProjectEditForm
              key={project.id}
              workspaceSlug={workspaceSlug}
              project={project}
              workspaceMembers={wsMembersData?.items ?? []}
            />
          ) : null}
        </>
      )}

      <Dialog open={addMemberOpen} onClose={() => setAddMemberOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleAddMember}>
          <DialogTitle>Add Project Member</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                select
                label="Workspace Member"
                value={newUserId}
                onChange={(e) => setNewUserId(e.target.value)}
                required
                fullWidth
              >
                {availableUsers.map((m) => (
                  <MenuItem key={m.userId} value={m.userId}>
                    {m.user?.name ?? m.userId}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Project Role"
                value={newRoleKey}
                onChange={(e) => setNewRoleKey(e.target.value)}
                fullWidth
              >
                {roles.map((r) => (
                  <MenuItem key={r.id} value={r.key}>
                    {r.name}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setAddMemberOpen(false)} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={addingMember || !newUserId}>
              {addingMember ? 'Adding...' : 'Add member'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {overrideTarget && project ? (
        <PermissionOverridesDialog
          key={overrideTarget.id}
          open={Boolean(overrideTarget)}
          memberName={overrideTarget.user?.name ?? overrideTarget.userId}
          initialAllow={overrideTarget.permissionOverrides?.allow ?? []}
          initialDeny={overrideTarget.permissionOverrides?.deny ?? []}
          saving={updatingMember}
          onClose={() => setOverrideTarget(null)}
          onSave={async (overrides) => {
            try {
              await updateMember({
                workspaceId: workspaceSlug,
                projectId: project.id,
                memberId: overrideTarget.id,
                body: { permissionOverrides: overrides },
              }).unwrap();
              setOverrideTarget(null);
              dispatch(
                enqueueToast({ message: 'Project permission overrides saved', severity: 'success' }),
              );
            } catch (err) {
              dispatch(
                enqueueToast({
                  message: getApiErrorMessage(err, 'Unable to update overrides'),
                  severity: 'error',
                }),
              );
            }
          }}
        />
      ) : null}

      <Dialog open={cloneOpen} onClose={() => setCloneOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleClone}>
          <DialogTitle>Clone Project</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                label="New project name"
                value={cloneName}
                onChange={(e) => setCloneName(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="New project key"
                value={cloneKey}
                onChange={(e) => setCloneKey(e.target.value.toUpperCase())}
                required
                fullWidth
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={cloneIncludeMembers}
                    onChange={(e) => setCloneIncludeMembers(e.target.checked)}
                  />
                }
                label="Copy project members & roles"
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setCloneOpen(false)} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={cloning}>
              {cloning ? 'Cloning...' : 'Clone project'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={archiveOpen}
        title="Archive project?"
        description={`Archive "${project?.name ?? ''}"?`}
        confirmText="Archive"
        loading={archiving}
        onCancel={() => setArchiveOpen(false)}
        onConfirm={() => void handleArchive()}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete project permanently?"
        description={`Delete "${project?.name ?? ''}" and all associated boards, workflows, and issues?`}
        confirmText="Delete project"
        destructive
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDeleteProject()}
      />

      {stagesOpen && project?.workflow ? (
        <WorkflowStagesDialog
          key={project.workflow.statuses.map((s) => `${s.id}:${s.name}:${s.order}`).join('|')}
          open={stagesOpen}
          onClose={() => setStagesOpen(false)}
          workspaceId={workspaceSlug}
          projectId={project.id}
          workflowName={project.workflow.name}
          initialStatuses={project.workflow.statuses}
        />
      ) : null}
    </WorkspaceShell>
  );
}

export default function ProjectDetailPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="detail" />}>
      <ProjectDetailContent />
    </React.Suspense>
  );
}
