'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import AddIcon from '@mui/icons-material/Add';
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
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
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { AppCard } from '@/components/ui/AppCard';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { SearchInput } from '@/components/ui/SearchInput';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { ISSUE_TYPES, type IssueType } from '@/lib/config/constants';
import { usePermissions } from '@/lib/hooks/usePermissions';
import type { ProjectStatus } from '@/models/Project';
import { useAppDispatch } from '@/store';
import {
  useArchiveProjectMutation,
  useCloneProjectMutation,
  useCreateProjectMutation,
  useGetProjectsQuery,
  type ProjectSummaryDto,
} from '@/store/api/projectApi';
import {
  useGetWorkspaceContextQuery,
  useGetWorkspaceMembersQuery,
} from '@/store/api/workspaceApi';
import { enqueueToast } from '@/store/slices/uiSlice';

const PROJECT_COLORS = ['#4F46E5', '#0EA5E9', '#16A34A', '#D97706', '#DC2626', '#7C3AED'];

function suggestProjectKey(name: string): string {
  const words = name.trim().toUpperCase().replace(/[^A-Z0-9\s]/g, '').split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words.map((w) => w[0]).join('').slice(0, 6);
  }
  return (words[0] ?? '').slice(0, 5);
}

function WorkspaceProjectsContent() {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<ProjectStatus | ''>('');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [cloneSource, setCloneSource] = React.useState<ProjectSummaryDto | null>(null);
  const [archiveTarget, setArchiveTarget] = React.useState<ProjectSummaryDto | null>(null);

  const [name, setName] = React.useState('');
  const [key, setKey] = React.useState('');
  const [keyTouched, setKeyTouched] = React.useState(false);
  const [description, setDescription] = React.useState('');
  const [leadId, setLeadId] = React.useState('');
  const [category, setCategory] = React.useState('software');
  const [avatarColor, setAvatarColor] = React.useState('#4F46E5');
  const [visibility, setVisibility] = React.useState<'workspace' | 'private'>('workspace');
  const [defaultBoardType, setDefaultBoardType] = React.useState<'kanban' | 'scrum'>('kanban');
  const [defaultIssueType, setDefaultIssueType] = React.useState<IssueType>('task');
  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');

  const [cloneName, setCloneName] = React.useState('');
  const [cloneKey, setCloneKey] = React.useState('');
  const [cloneIncludeMembers, setCloneIncludeMembers] = React.useState(true);

  const { data: context } = useGetWorkspaceContextQuery(workspaceSlug);
  const { can } = usePermissions(context?.permissions);
  const { data: membersData } = useGetWorkspaceMembersQuery({ workspaceId: workspaceSlug, limit: 100 });
  const { data: projectsData, isLoading } = useGetProjectsQuery({
    workspaceId: workspaceSlug,
    search: search.trim() || undefined,
    status: statusFilter || undefined,
    includeArchived: statusFilter === 'archived',
  });

  const [createProject, { isLoading: creating }] = useCreateProjectMutation();
  const [cloneProject, { isLoading: cloning }] = useCloneProjectMutation();
  const [archiveProject, { isLoading: archiving }] = useArchiveProjectMutation();

  const projects = projectsData?.items ?? [];
  const members = membersData?.items ?? [];

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const created = await createProject({
        workspaceId: workspaceSlug,
        name: name.trim(),
        key: key.toUpperCase().trim(),
        description: description.trim() || undefined,
        leadId: leadId || undefined,
        category,
        avatarColor,
        visibility,
        defaultBoardType,
        defaultIssueType,
        startDate: startDate || null,
        endDate: endDate || null,
      }).unwrap();
      setCreateOpen(false);
      setName('');
      setKey('');
      setKeyTouched(false);
      setDescription('');
      setStartDate('');
      setEndDate('');
      dispatch(enqueueToast({ message: `Project ${created.key} created`, severity: 'success' }));
      router.push(`/${workspaceSlug}/projects/${created.key}`);
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to create project'),
          severity: 'error',
        }),
      );
    }
  };

  const handleClone = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!cloneSource) return;
    try {
      const cloned = await cloneProject({
        workspaceId: workspaceSlug,
        projectId: cloneSource.id,
        name: cloneName.trim(),
        key: cloneKey.toUpperCase().trim(),
        includeMembers: cloneIncludeMembers,
      }).unwrap();
      setCloneSource(null);
      dispatch(enqueueToast({ message: `Project cloned as ${cloned.key}`, severity: 'success' }));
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
    if (!archiveTarget) return;
    try {
      await archiveProject({
        workspaceId: workspaceSlug,
        projectId: archiveTarget.id,
      }).unwrap();
      setArchiveTarget(null);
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

  return (
    <WorkspaceShell
      workspaceSlug={workspaceSlug}
      breadcrumbs={[
        { label: context?.workspace.name ?? workspaceSlug, href: `/${workspaceSlug}` },
        { label: 'Projects' },
      ]}
    >
      <PageHeader
        title="Projects"
        subtitle="Manage multi-team projects, issue key counters, workflows, and progress."
        actions={
          <PermissionGate permissions={context?.permissions ?? []} require="projects:create">
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon fontSize="small" />}
              onClick={() => setCreateOpen(true)}
            >
              Create project
            </Button>
          </PermissionGate>
        }
      />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2.5 }}>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search projects by name or key..."
          sx={{ width: { xs: '100%', sm: 280 } }}
        />
        <TextField
          select
          size="small"
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | '')}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">Active &amp; Planned</MenuItem>
          <MenuItem value="planned">Planned</MenuItem>
          <MenuItem value="active">Active</MenuItem>
          <MenuItem value="on_hold">On Hold</MenuItem>
          <MenuItem value="completed">Completed</MenuItem>
          <MenuItem value="archived">Archived</MenuItem>
        </TextField>
      </Stack>

      {isLoading ? (
        <LoadingSkeleton variant="card" count={3} />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects found"
          description="Create your first project to track epics, stories, bugs, and sprints."
          action={
            can('projects:create') ? (
              <Button variant="contained" size="small" onClick={() => setCreateOpen(true)}>
                Create project
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Grid container spacing={2.5}>
          {projects.map((project) => (
            <Grid key={project.id} size={{ xs: 12, md: 6, lg: 4 }}>
              <AppCard
                title={
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                    <Avatar
                      sx={{
                        width: 30,
                        height: 30,
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        bgcolor: project.avatar.color,
                      }}
                    >
                      {project.key.slice(0, 3)}
                    </Avatar>
                    <Link
                      href={`/${workspaceSlug}/projects/${project.key}`}
                      className="no-underline text-inherit"
                    >
                      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                        {project.name}
                      </Typography>
                    </Link>
                  </Stack>
                }
                subtitle={`${project.key} · ${project.category} · ${project.settings.defaultBoardType}`}
                action={
                  <Stack direction="row" spacing={0.25}>
                    {can('projects:create') ? (
                      <Tooltip title="Clone project">
                        <IconButton
                          size="small"
                          aria-label={`Clone ${project.name}`}
                          onClick={() => {
                            setCloneSource(project);
                            setCloneName(`${project.name} Copy`);
                            setCloneKey(`${project.key.slice(0, 7)}2`);
                          }}
                        >
                          <ContentCopyOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    ) : null}
                    {can('projects:manage') && project.status !== 'archived' ? (
                      <Tooltip title="Archive project">
                        <IconButton
                          size="small"
                          aria-label={`Archive ${project.name}`}
                          onClick={() => setArchiveTarget(project)}
                        >
                          <ArchiveOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    ) : null}
                  </Stack>
                }
              >
                <Stack spacing={1.5}>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {project.description || 'No project description provided.'}
                  </Typography>

                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <Chip label={project.status} size="small" variant="outlined" />
                    <Chip label={project.visibility} size="small" variant="outlined" />
                    <Chip
                      label={`${project.memberCount} members`}
                      size="small"
                      variant="outlined"
                    />
                  </Stack>

                  <Box>
                    <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="caption" color="text.secondary">
                        Progress ({project.progress.doneIssues}/{project.progress.totalIssues} issues)
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>
                        {project.progress.completionPercentage}%
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={project.progress.completionPercentage}
                    />
                  </Box>

                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary">
                      Lead: {project.lead?.name ?? 'Unassigned'}
                    </Typography>
                    <Button
                      component={Link}
                      href={`/${workspaceSlug}/projects/${project.key}`}
                      size="small"
                    >
                      Open
                    </Button>
                  </Stack>
                </Stack>
              </AppCard>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleCreate}>
          <DialogTitle>Create Project</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Project name"
                  value={name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setName(val);
                    if (!keyTouched) setKey(suggestProjectKey(val));
                  }}
                  required
                  fullWidth
                  autoFocus
                />
                <TextField
                  label="Key"
                  value={key}
                  onChange={(e) => {
                    setKeyTouched(true);
                    setKey(e.target.value.toUpperCase());
                  }}
                  placeholder="DEV"
                  required
                  sx={{ minWidth: 140 }}
                  helperText="e.g. DEV, APP"
                />
              </Stack>

              <TextField
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                multiline
                rows={2}
                fullWidth
              />

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  label="Project lead"
                  value={leadId}
                  onChange={(e) => setLeadId(e.target.value)}
                  fullWidth
                >
                  <MenuItem value="">Current user</MenuItem>
                  {members.map((m) => (
                    <MenuItem key={m.userId} value={m.userId}>
                      {m.user?.name ?? m.userId}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  select
                  label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  fullWidth
                >
                  <MenuItem value="software">Software</MenuItem>
                  <MenuItem value="design">Design</MenuItem>
                  <MenuItem value="marketing">Marketing</MenuItem>
                  <MenuItem value="operations">Operations</MenuItem>
                  <MenuItem value="research">Research</MenuItem>
                </TextField>
              </Stack>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  label="Default board"
                  value={defaultBoardType}
                  onChange={(e) => setDefaultBoardType(e.target.value as 'kanban' | 'scrum')}
                  fullWidth
                >
                  <MenuItem value="kanban">Kanban</MenuItem>
                  <MenuItem value="scrum">Scrum</MenuItem>
                </TextField>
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
                  label="Visibility"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'workspace' | 'private')}
                  fullWidth
                >
                  <MenuItem value="workspace">Workspace</MenuItem>
                  <MenuItem value="private">Private</MenuItem>
                </TextField>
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

              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  Color:
                </Typography>
                {PROJECT_COLORS.map((color) => (
                  <Box
                    key={color}
                    onClick={() => setAvatarColor(color)}
                    sx={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      bgcolor: color,
                      cursor: 'pointer',
                      border: avatarColor === color ? '2px solid' : 'none',
                      borderColor: 'text.primary',
                    }}
                  />
                ))}
              </Stack>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setCreateOpen(false)} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={creating}>
              {creating ? 'Creating...' : 'Create project'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(cloneSource)} onClose={() => setCloneSource(null)} maxWidth="xs" fullWidth>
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
            <Button onClick={() => setCloneSource(null)} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={cloning}>
              {cloning ? 'Cloning...' : 'Clone project'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive project?"
        description={`Archive "${archiveTarget?.name ?? ''}"? It will be hidden from active lists.`}
        confirmText="Archive"
        loading={archiving}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => void handleArchive()}
      />
    </WorkspaceShell>
  );
}

export default function WorkspaceProjectsPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="card" count={3} />}>
      <WorkspaceProjectsContent />
    </React.Suspense>
  );
}
