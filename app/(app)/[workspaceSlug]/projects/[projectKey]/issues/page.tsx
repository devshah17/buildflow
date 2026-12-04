'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import PlaylistAddCheckOutlined from '@mui/icons-material/PlaylistAddCheckOutlined';
import ViewKanbanOutlined from '@mui/icons-material/ViewKanbanOutlined';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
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
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { CreateIssueDialog } from '@/components/features/issues/CreateIssueDialog';
import { IssueDetailDrawer } from '@/components/features/issues/IssueDetailDrawer';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  IssuePriorityChip,
  IssueTypeBadge,
  STATUS_CATEGORY_COLOR,
} from '@/components/ui/IssueTypeBadge';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useToast } from '@/lib/hooks/useToast';
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  type IssuePriority,
  type IssueType,
} from '@/lib/config/constants';
import {
  useCreateProjectComponentMutation,
  useCreateProjectLabelMutation,
  useDeleteProjectComponentMutation,
  useDeleteProjectLabelMutation,
  useListIssuesQuery,
  useListProjectComponentsQuery,
  useListProjectLabelsQuery,
} from '@/store/api/issueApi';
import { useGetProjectDetailsQuery } from '@/store/api/projectApi';
import { useGetWorkspaceMembersQuery } from '@/store/api/workspaceApi';

function ProjectIssuesContent() {
  const { workspaceSlug, projectKey } = useParams<{
    workspaceSlug: string;
    projectKey: string;
  }>();
  const router = useRouter();

  const {
    data: project,
    isLoading: projectLoading,
    isError: projectError,
    refetch: refetchProject,
  } = useGetProjectDetailsQuery({ workspaceId: workspaceSlug, projectId: projectKey });

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<IssueType | ''>('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<IssuePriority | ''>('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [labelFilter, setLabelFilter] = useState('');
  const [componentFilter, setComponentFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedIssueKey, setSelectedIssueKey] = useState<string | null>(null);
  const [taxonomyOpen, setTaxonomyOpen] = useState(false);
  const [taxonomyTab, setTaxonomyTab] = useState(0);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#4F46E5');
  const [newCompName, setNewCompName] = useState('');
  const [newCompDesc, setNewCompDesc] = useState('');
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);

  const { data: issuesData, isLoading: issuesLoading } = useListIssuesQuery(
    {
      workspaceId: workspaceSlug,
      projectId: project?.id ?? projectKey,
      page,
      limit: 25,
      search: search.trim() || undefined,
      type: typeFilter || undefined,
      statusId: statusFilter || undefined,
      priority: priorityFilter || undefined,
      assigneeId: assigneeFilter || undefined,
      labelId: labelFilter || undefined,
      componentId: componentFilter || undefined,
    },
    { skip: !project },
  );

  const { data: membersData } = useGetWorkspaceMembersQuery(
    { workspaceId: workspaceSlug, limit: 100 },
    { skip: !project },
  );
  const { data: labels = [] } = useListProjectLabelsQuery(
    { workspaceId: workspaceSlug, projectId: project?.id ?? projectKey },
    { skip: !project },
  );
  const { data: components = [] } = useListProjectComponentsQuery(
    { workspaceId: workspaceSlug, projectId: project?.id ?? projectKey },
    { skip: !project },
  );

  const toast = useToast();
  const [createLabel] = useCreateProjectLabelMutation();
  const [deleteLabel] = useDeleteProjectLabelMutation();
  const [createComponent] = useCreateProjectComponentMutation();
  const [deleteComponent] = useDeleteProjectComponentMutation();

  const handleAddLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !newLabelName.trim()) return;
    setTaxonomyError(null);
    try {
      await createLabel({
        workspaceId: workspaceSlug,
        projectId: project.id,
        name: newLabelName.trim(),
        color: newLabelColor,
      }).unwrap();
      toast.success(`Label "${newLabelName.trim()}" added`);
      setNewLabelName('');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create label');
      setTaxonomyError(msg);
      toast.error(msg);
    }
  };

  const handleAddComponent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !newCompName.trim()) return;
    setTaxonomyError(null);
    try {
      await createComponent({
        workspaceId: workspaceSlug,
        projectId: project.id,
        name: newCompName.trim(),
        description: newCompDesc.trim() || undefined,
      }).unwrap();
      toast.success(`Component "${newCompName.trim()}" added`);
      setNewCompName('');
      setNewCompDesc('');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create component');
      setTaxonomyError(msg);
      toast.error(msg);
    }
  };

  const items = issuesData?.items ?? [];
  const totalPages = issuesData?.meta?.totalPages ?? 1;
  const members = membersData?.items ?? [];

  return (
    <WorkspaceShell
      workspaceSlug={workspaceSlug}
      breadcrumbs={[
        { label: workspaceSlug, href: `/${workspaceSlug}` },
        { label: 'Projects', href: `/${workspaceSlug}/projects` },
        { label: project?.key ?? projectKey, href: `/${workspaceSlug}/projects/${projectKey}` },
        { label: 'Issues' },
      ]}
    >
      {projectLoading ? (
        <LoadingSkeleton variant="table" />
      ) : projectError || !project ? (
        <ErrorState
          title="Project not found"
          message="Could not load project issues."
          onRetry={() => void refetchProject()}
        />
      ) : (
        <>
          <PageHeader
            title={`${project.key} Issues`}
            subtitle={`Browse, filter, and manage issues for ${project.name}.`}
            actions={
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                <Button
                  component={Link}
                  href={`/${workspaceSlug}/projects/${project.key}/board`}
                  variant="outlined"
                  startIcon={<ViewKanbanOutlined />}
                >
                  Board
                </Button>
                <Button
                  component={Link}
                  href={`/${workspaceSlug}/projects/${project.key}/backlog`}
                  variant="outlined"
                  startIcon={<PlaylistAddCheckOutlined />}
                >
                  Backlog
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<LocalOfferOutlined />}
                  onClick={() => setTaxonomyOpen(true)}
                >
                  Labels & Components
                </Button>
                <PermissionGate permissions={project.permissions} require="issues:create">
                  <Button
                    variant="contained"
                    startIcon={<AddOutlined />}
                    onClick={() => setCreateOpen(true)}
                  >
                    Create Issue
                  </Button>
                </PermissionGate>
              </Stack>
            }
          />

          {/* Filters */}
          <Paper variant="outlined" sx={{ p: 2, mb: 2.5, borderRadius: '20px' }}>
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Search by key or title..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchOutlined fontSize="small" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="filter-type-label">Type</InputLabel>
                  <Select
                    labelId="filter-type-label"
                    label="Type"
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value as IssueType | '');
                      setPage(1);
                    }}
                  >
                    <MenuItem value="">All</MenuItem>
                    {ISSUE_TYPES.map((t) => (
                      <MenuItem key={t} value={t}>
                        {t.replace('_', ' ')}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="filter-status-label">Status</InputLabel>
                  <Select
                    labelId="filter-status-label"
                    label="Status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="">All</MenuItem>
                    {(project.workflow?.statuses ?? []).map((s) => (
                      <MenuItem key={s.id} value={s.id}>
                        {s.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="filter-priority-label">Priority</InputLabel>
                  <Select
                    labelId="filter-priority-label"
                    label="Priority"
                    value={priorityFilter}
                    onChange={(e) => {
                      setPriorityFilter(e.target.value as IssuePriority | '');
                      setPage(1);
                    }}
                  >
                    <MenuItem value="">All</MenuItem>
                    {ISSUE_PRIORITIES.map((p) => (
                      <MenuItem key={p} value={p}>
                        {p}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="filter-assignee-label">Assignee</InputLabel>
                  <Select
                    labelId="filter-assignee-label"
                    label="Assignee"
                    value={assigneeFilter}
                    onChange={(e) => {
                      setAssigneeFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="">All</MenuItem>
                    <MenuItem value="unassigned">Unassigned</MenuItem>
                    {members.map((m) => (
                      <MenuItem key={m.userId} value={m.userId}>
                        {m.user?.name || m.user?.email || m.userId}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="filter-label-label">Label</InputLabel>
                  <Select
                    labelId="filter-label-label"
                    label="Label"
                    value={labelFilter}
                    onChange={(e) => {
                      setLabelFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="">All</MenuItem>
                    {labels.map((l) => (
                      <MenuItem key={l.id} value={l.id}>
                        {l.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="filter-component-label">Component</InputLabel>
                  <Select
                    labelId="filter-component-label"
                    label="Component"
                    value={componentFilter}
                    onChange={(e) => {
                      setComponentFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="">All</MenuItem>
                    {components.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          </Paper>

          {/* Issues Table */}
          {issuesLoading ? (
            <LoadingSkeleton variant="table" />
          ) : items.length === 0 ? (
            <EmptyState
              title="No issues match these filters"
              description="Create a new issue or clear your active filters to view work items."
              action={
                <PermissionGate permissions={project.permissions} require="issues:create">
                  <Button
                    variant="contained"
                    startIcon={<AddOutlined />}
                    onClick={() => setCreateOpen(true)}
                  >
                    Create First Issue
                  </Button>
                </PermissionGate>
              }
            />
          ) : (
            <>
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '20px', overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Key</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Title</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Priority</TableCell>
                      <TableCell>Assignee</TableCell>
                      <TableCell align="right">Points</TableCell>
                      <TableCell align="right">Open</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map((issue) => (
                      <TableRow
                        key={issue.id}
                        hover
                        sx={{ cursor: 'pointer' }}
                        onClick={() => setSelectedIssueKey(issue.key)}
                      >
                        <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {issue.key}
                        </TableCell>
                        <TableCell>
                          <IssueTypeBadge type={issue.type} />
                        </TableCell>
                        <TableCell sx={{ maxWidth: 420 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                            {issue.title}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            color={STATUS_CATEGORY_COLOR[issue.statusCategory]}
                            label={issue.statusName}
                          />
                        </TableCell>
                        <TableCell>
                          <IssuePriorityChip priority={issue.priority} />
                        </TableCell>
                        <TableCell>
                          {issue.assignee ? (
                            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                              <Avatar sx={{ width: 22, height: 22, fontSize: '0.7rem' }}>
                                {issue.assignee.name.charAt(0).toUpperCase()}
                              </Avatar>
                              <Typography variant="body2" noWrap>
                                {issue.assignee.name}
                              </Typography>
                            </Stack>
                          ) : (
                            <Typography variant="caption" color="text.secondary">
                              Unassigned
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          {issue.storyPoints !== null ? issue.storyPoints : '—'}
                        </TableCell>
                        <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                          <Tooltip title="Open full page">
                            <IconButton
                              size="small"
                              component={Link}
                              href={`/${workspaceSlug}/projects/${project.key}/issues/${issue.key}`}
                              aria-label={`Open ${issue.key}`}
                            >
                              <OpenInNewOutlined fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {totalPages > 1 && (
                <Stack sx={{ mt: 2.5, alignItems: 'center' }}>
                  <Pagination
                    page={page}
                    count={totalPages}
                    onChange={(_e, nextPage) => setPage(nextPage)}
                  />
                </Stack>
              )}
            </>
          )}

          {/* Create Issue Modal */}
          <CreateIssueDialog
            open={createOpen}
            onClose={() => setCreateOpen(false)}
            workspaceId={workspaceSlug}
            projectId={project.id}
            workflowStatuses={project.workflow?.statuses ?? []}
            defaultIssueType={project.settings.defaultIssueType}
            onCreated={(issueKey) => setSelectedIssueKey(issueKey)}
          />

          {/* Slide-over Issue Detail Drawer */}
          <IssueDetailDrawer
            open={Boolean(selectedIssueKey)}
            onClose={() => setSelectedIssueKey(null)}
            workspaceId={workspaceSlug}
            workspaceSlug={workspaceSlug}
            projectId={project.id}
            projectKey={project.key}
            issueIdOrKey={selectedIssueKey}
            permissions={project.permissions}
            onSelectIssueKey={(key) => setSelectedIssueKey(key)}
            onMoved={(targetProjectKey, newKey) => {
              setSelectedIssueKey(null);
              router.push(`/${workspaceSlug}/projects/${targetProjectKey}/issues/${newKey}`);
            }}
          />

          {/* Labels & Components Manager Dialog */}
          <Dialog
            open={taxonomyOpen}
            onClose={() => setTaxonomyOpen(false)}
            fullWidth
            maxWidth="sm"
          >
            <DialogTitle>{project.key} Labels & Components</DialogTitle>
            <DialogContent dividers>
              {taxonomyError && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {taxonomyError}
                </Alert>
              )}
              <Tabs value={taxonomyTab} onChange={(_e, v: number) => setTaxonomyTab(v)} sx={{ mb: 2 }}>
                <Tab label={`Labels (${labels.length})`} />
                <Tab label={`Components (${components.length})`} />
              </Tabs>

              {taxonomyTab === 0 ? (
                <Stack spacing={2}>
                  {project.permissions.includes('issues:edit') && (
                    <Box component="form" onSubmit={handleAddLabel}>
                      <Stack direction="row" spacing={1}>
                        <TextField
                          size="small"
                          label="New Label"
                          value={newLabelName}
                          onChange={(e) => setNewLabelName(e.target.value)}
                          fullWidth
                        />
                        <TextField
                          size="small"
                          type="color"
                          value={newLabelColor}
                          onChange={(e) => setNewLabelColor(e.target.value)}
                          sx={{ width: 64 }}
                        />
                        <Button type="submit" variant="contained">
                          Add
                        </Button>
                      </Stack>
                    </Box>
                  )}
                  <Divider />
                  <Stack spacing={1}>
                    {labels.map((l) => (
                      <Stack
                        key={l.id}
                        direction="row"
                        sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                      >
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: '50%',
                              bgcolor: l.color,
                            }}
                          />
                          <Typography variant="body2">{l.name}</Typography>
                        </Stack>
                        {!l.isGlobal && project.permissions.includes('issues:edit') && (
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() =>
                              deleteLabel({
                                workspaceId: workspaceSlug,
                                projectId: project.id,
                                labelId: l.id,
                              })
                            }
                          >
                            <DeleteOutlined fontSize="small" />
                          </IconButton>
                        )}
                      </Stack>
                    ))}
                  </Stack>
                </Stack>
              ) : (
                <Stack spacing={2}>
                  {project.permissions.includes('projects:manage') && (
                    <Box component="form" onSubmit={handleAddComponent}>
                      <Stack spacing={1.25}>
                        <TextField
                          size="small"
                          label="Component Name"
                          value={newCompName}
                          onChange={(e) => setNewCompName(e.target.value)}
                          fullWidth
                        />
                        <Stack direction="row" spacing={1}>
                          <TextField
                            size="small"
                            label="Description (optional)"
                            value={newCompDesc}
                            onChange={(e) => setNewCompDesc(e.target.value)}
                            fullWidth
                          />
                          <Button type="submit" variant="contained">
                            Add
                          </Button>
                        </Stack>
                      </Stack>
                    </Box>
                  )}
                  <Divider />
                  <Stack spacing={1}>
                    {components.map((c) => (
                      <Stack
                        key={c.id}
                        direction="row"
                        sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                      >
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {c.name}
                          </Typography>
                          {c.description && (
                            <Typography variant="caption" color="text.secondary">
                              {c.description}
                            </Typography>
                          )}
                        </Box>
                        {project.permissions.includes('projects:manage') && (
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() =>
                              deleteComponent({
                                workspaceId: workspaceSlug,
                                projectId: project.id,
                                componentId: c.id,
                              })
                            }
                          >
                            <DeleteOutlined fontSize="small" />
                          </IconButton>
                        )}
                      </Stack>
                    ))}
                  </Stack>
                </Stack>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setTaxonomyOpen(false)}>Close</Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </WorkspaceShell>
  );
}

export default function ProjectIssuesPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="table" />}>
      <ProjectIssuesContent />
    </Suspense>
  );
}
