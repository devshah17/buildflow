'use client';

import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DriveFileMoveOutlined from '@mui/icons-material/DriveFileMoveOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import FileCopyOutlined from '@mui/icons-material/FileCopyOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useCallback, useMemo, useState } from 'react';
import { CreateIssueDialog } from '@/components/features/issues/CreateIssueDialog';
import {
  CloneIssueDialog,
  DeleteIssueDialog,
  MoveIssueDialog,
} from '@/components/features/issues/IssueActionDialogs';
import { IssueActivityTab, IssueLinksTab } from '@/components/features/issues/IssueCollabTabs';
import { IssueCommentsTab } from '@/components/features/issues/IssueCommentsTab';
import { IssuePropertiesSidebar } from '@/components/features/issues/IssuePropertiesSidebar';
import { IssueSubtasksCard } from '@/components/features/issues/IssueSubtasksCard';
import {
  IssuePriorityChip,
  IssueTypeBadge,
  STATUS_CATEGORY_COLOR,
} from '@/components/ui/IssueTypeBadge';
import { RichTextContent, RichTextEditor } from '@/components/ui/RichTextEditor';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import type { Permission } from '@/lib/config/permissions';
import { useToast } from '@/lib/hooks/useToast';
import {
  useGetIssueDetailsQuery,
  useGetProjectsQuery,
  useGetWorkspaceMembersQuery,
  useListIssuesQuery,
  useListProjectComponentsQuery,
  useListProjectLabelsQuery,
  useToggleWatchIssueMutation,
  useUpdateIssueMutation,
} from '@/store/api';

interface IssueDetailViewProps {
  workspaceId: string;
  workspaceSlug: string;
  projectId: string;
  projectKey: string;
  issueIdOrKey: string;
  permissions: Permission[];
  inDrawer?: boolean;
  onSelectIssueKey?: (issueKey: string) => void;
  onDeleted?: () => void;
  onMoved?: (targetProjectKey: string, newIssueKey: string) => void;
}

export function IssueDetailView({
  workspaceId,
  workspaceSlug,
  projectId,
  projectKey,
  issueIdOrKey,
  permissions,
  inDrawer = false,
  onSelectIssueKey,
  onDeleted,
  onMoved,
}: IssueDetailViewProps) {
  const { data: session } = useSession();
  const currentUserId = session?.user?.id ?? '';
  const toast = useToast();

  const { data: issue, isLoading, error } = useGetIssueDetailsQuery({
    workspaceId,
    projectId,
    issueId: issueIdOrKey,
  });
  const { data: membersData } = useGetWorkspaceMembersQuery({ workspaceId, limit: 100 });
  const { data: labels = [] } = useListProjectLabelsQuery({ workspaceId, projectId });
  const { data: components = [] } = useListProjectComponentsQuery({ workspaceId, projectId });
  const { data: epicsData } = useListIssuesQuery({
    workspaceId,
    projectId,
    type: 'epic',
    limit: 100,
  });
  const { data: projectsData } = useGetProjectsQuery({ workspaceId, limit: 100 });

  const [updateIssue] = useUpdateIssueMutation();
  const [toggleWatch] = useToggleWatchIssueMutation();

  const [tab, setTab] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState('');
  const [editingCriteria, setEditingCriteria] = useState(false);
  const [criteriaDraft, setCriteriaDraft] = useState('');
  const [subtaskDialogOpen, setSubtaskDialogOpen] = useState(false);
  const [cloneDialogOpen, setCloneDialogOpen] = useState(false);
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const canEdit = permissions.includes('issues:edit');
  const canDelete = permissions.includes('issues:delete');
  const canAssign = permissions.includes('issues:assign');
  const canTransition = permissions.includes('issues:transition');
  const canCreate = permissions.includes('issues:create');
  const canComment = permissions.includes('comments:create');
  const canModerate = permissions.includes('comments:moderate');

  const members = useMemo(
    () =>
      (membersData?.items ?? []).map((m) => ({
        userId: m.userId,
        name: m.user?.name || m.user?.email || m.userId,
      })),
    [membersData],
  );
  const epics = useMemo(() => epicsData?.items ?? [], [epicsData]);
  const otherProjects = useMemo(
    () => (projectsData?.items ?? []).filter((p) => p.id !== issue?.projectId),
    [issue?.projectId, projectsData],
  );

  const applyFieldUpdate = useCallback(
    async (patch: Record<string, unknown>, successMsg?: string) => {
      if (!issue) return;
      setErrorBanner(null);
      try {
        await updateIssue({ workspaceId, projectId, issueId: issue.id, ...patch }).unwrap();
        if (successMsg) toast.success(successMsg);
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to update issue');
        setErrorBanner(msg);
        toast.error(msg);
      }
    },
    [issue, projectId, toast, updateIssue, workspaceId],
  );

  const handleCopyShareLink = useCallback(async () => {
    if (!issue) return;
    const shareUrl = `${window.location.origin}/${workspaceSlug}/projects/${projectKey}/issues/${issue.key}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.info(`Copied link for ${issue.key}`);
    } catch {
      toast.info(`Share path: ${shareUrl}`);
    }
  }, [issue, projectKey, toast, workspaceSlug]);

  const handleToggleWatch = useCallback(async () => {
    if (!issue) return;
    try {
      const res = await toggleWatch({ workspaceId, projectId, issueId: issue.id }).unwrap();
      toast.info(res.isWatching ? `Watching ${issue.key}` : `Unwatched ${issue.key}`);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to update watcher');
      setErrorBanner(msg);
      toast.error(msg);
    }
  }, [issue, projectId, toast, toggleWatch, workspaceId]);

  if (isLoading) {
    return (
      <Stack spacing={2} sx={{ p: 2 }}>
        <Skeleton variant="text" width="40%" height={36} />
        <Skeleton variant="rectangular" height={180} sx={{ borderRadius: 2 }} />
      </Stack>
    );
  }

  if (error || !issue) {
    return (
      <Alert severity="error" sx={{ m: 2 }}>
        {getApiErrorMessage(error, 'Failed to load issue details')}
      </Alert>
    );
  }

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ mb: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <IssueTypeBadge type={issue.type} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
            {issue.key}
          </Typography>
          <Chip
            size="small"
            color={STATUS_CATEGORY_COLOR[issue.statusCategory]}
            label={issue.statusName}
          />
          <IssuePriorityChip priority={issue.priority} />
        </Stack>

        <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap' }}>
          <Tooltip title={issue.isWatching ? 'Unwatch issue' : 'Watch issue'}>
            <Button
              size="small"
              variant={issue.isWatching ? 'contained' : 'outlined'}
              startIcon={issue.isWatching ? <VisibilityOutlined /> : <VisibilityOffOutlined />}
              onClick={handleToggleWatch}
            >
              {issue.watcherCount}
            </Button>
          </Tooltip>
          <Tooltip title="Copy issue link">
            <IconButton size="small" onClick={handleCopyShareLink} aria-label="Copy issue link">
              <ContentCopyOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
          {inDrawer && (
            <Tooltip title="Open full page">
              <IconButton
                size="small"
                component={Link}
                href={`/${workspaceSlug}/projects/${projectKey}/issues/${issue.key}`}
                aria-label="Open full issue page"
              >
                <OpenInNewOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {canCreate && (
            <Tooltip title="Clone issue">
              <IconButton
                size="small"
                onClick={() => setCloneDialogOpen(true)}
                aria-label="Clone issue"
              >
                <FileCopyOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {canEdit && otherProjects.length > 0 && (
            <Tooltip title="Move to project">
              <IconButton
                size="small"
                onClick={() => setMoveDialogOpen(true)}
                aria-label="Move issue"
              >
                <DriveFileMoveOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {canDelete && (
            <Tooltip title="Delete issue">
              <IconButton
                size="small"
                color="error"
                onClick={() => setDeleteDialogOpen(true)}
                aria-label="Delete issue"
              >
                <DeleteOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      </Stack>

      {errorBanner && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErrorBanner(null)}>
          {errorBanner}
        </Alert>
      )}

      {editingTitle ? (
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ mb: 2.5, alignItems: 'center', flexWrap: 'wrap' }}
        >
          <TextField
            fullWidth
            size="small"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            autoFocus
            sx={{ flex: '1 1 220px' }}
          />
          <Button
            variant="contained"
            size="small"
            onClick={async () => {
              await applyFieldUpdate({ title: titleDraft.trim() }, 'Title updated');
              setEditingTitle(false);
            }}
          >
            Save
          </Button>
          <Button size="small" onClick={() => setEditingTitle(false)}>
            Cancel
          </Button>
        </Stack>
      ) : (
        <Stack direction="row" spacing={1} sx={{ mb: 2.5, alignItems: 'center' }}>
          <Typography variant="h5" sx={{ fontWeight: 700, flex: 1 }}>
            {issue.title}
          </Typography>
          {canEdit && (
            <IconButton
              size="small"
              onClick={() => {
                setTitleDraft(issue.title);
                setEditingTitle(true);
              }}
              aria-label="Edit title"
            >
              <EditOutlined fontSize="small" />
            </IconButton>
          )}
        </Stack>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: inDrawer ? 12 : 7, lg: 8 }}>
          <Tabs
            value={tab}
            onChange={(_e, v: number) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ borderBottom: 1, borderColor: 'divider', mb: 2.5 }}
          >
            <Tab label="Details" />
            <Tab label="Comments" />
            <Tab label="Activity" />
            <Tab label="Linked Issues" />
          </Tabs>

          {tab === 0 && (
            <Stack spacing={3}>
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '20px' }}>
                <Stack direction="row" sx={{ mb: 1.5, justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Description
                  </Typography>
                  {canEdit && !editingDesc && (
                    <Button
                      size="small"
                      startIcon={<EditOutlined />}
                      onClick={() => {
                        setDescDraft(issue.description);
                        setEditingDesc(true);
                      }}
                    >
                      Edit
                    </Button>
                  )}
                </Stack>
                {editingDesc ? (
                  <Stack spacing={1.5}>
                    <RichTextEditor value={descDraft} onChange={setDescDraft} minHeight={150} />
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="contained"
                        onClick={async () => {
                          await applyFieldUpdate({ description: descDraft }, 'Description saved');
                          setEditingDesc(false);
                        }}
                      >
                        Save
                      </Button>
                      <Button size="small" onClick={() => setEditingDesc(false)}>
                        Cancel
                      </Button>
                    </Stack>
                  </Stack>
                ) : (
                  <RichTextContent html={issue.description} emptyText="No description added yet." />
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '20px' }}>
                <Stack direction="row" sx={{ mb: 1.5, justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Acceptance Criteria
                  </Typography>
                  {canEdit && !editingCriteria && (
                    <Button
                      size="small"
                      startIcon={<EditOutlined />}
                      onClick={() => {
                        setCriteriaDraft(issue.acceptanceCriteria);
                        setEditingCriteria(true);
                      }}
                    >
                      Edit
                    </Button>
                  )}
                </Stack>
                {editingCriteria ? (
                  <Stack spacing={1.5}>
                    <RichTextEditor
                      value={criteriaDraft}
                      onChange={setCriteriaDraft}
                      minHeight={110}
                    />
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="contained"
                        onClick={async () => {
                          await applyFieldUpdate(
                            { acceptanceCriteria: criteriaDraft },
                            'Acceptance criteria saved',
                          );
                          setEditingCriteria(false);
                        }}
                      >
                        Save
                      </Button>
                      <Button size="small" onClick={() => setEditingCriteria(false)}>
                        Cancel
                      </Button>
                    </Stack>
                  </Stack>
                ) : (
                  <RichTextContent
                    html={issue.acceptanceCriteria}
                    emptyText="No acceptance criteria defined."
                  />
                )}
              </Paper>

              <IssueSubtasksCard
                workspaceId={workspaceId}
                projectId={projectId}
                issueType={issue.type}
                subtasks={issue.subtasks}
                canCreate={canCreate}
                canEdit={canEdit}
                onOpenAddSubtask={() => setSubtaskDialogOpen(true)}
                onSelectIssueKey={onSelectIssueKey}
                onError={setErrorBanner}
              />
            </Stack>
          )}

          {tab === 1 && (
            <IssueCommentsTab
              workspaceId={workspaceId}
              projectId={projectId}
              issueId={issue.id}
              currentUserId={currentUserId}
              canComment={canComment}
              canModerate={canModerate}
              members={members}
            />
          )}

          {tab === 2 && (
            <IssueActivityTab
              workspaceId={workspaceId}
              projectId={projectId}
              issueId={issue.id}
            />
          )}

          {tab === 3 && (
            <IssueLinksTab
              workspaceId={workspaceId}
              projectId={projectId}
              issueId={issue.id}
              canEdit={canEdit}
              onSelectIssueKey={onSelectIssueKey}
            />
          )}
        </Grid>

        <Grid size={{ xs: 12, md: inDrawer ? 12 : 5, lg: 4 }}>
          <IssuePropertiesSidebar
            issue={issue}
            canEdit={canEdit}
            canAssign={canAssign}
            canTransition={canTransition}
            members={members}
            epics={epics}
            labels={labels}
            components={components}
            onApplyFieldUpdate={applyFieldUpdate}
            onSelectIssueKey={onSelectIssueKey}
          />
        </Grid>
      </Grid>

      <CreateIssueDialog
        open={subtaskDialogOpen}
        onClose={() => setSubtaskDialogOpen(false)}
        workspaceId={workspaceId}
        projectId={projectId}
        workflowStatuses={issue.workflowStatuses}
        defaultIssueType="subtask"
        parentIssue={{ id: issue.id, key: issue.key, title: issue.title }}
      />

      {cloneDialogOpen && (
        <CloneIssueDialog
          key={issue.id}
          open={cloneDialogOpen}
          onClose={() => setCloneDialogOpen(false)}
          workspaceId={workspaceId}
          projectId={projectId}
          issueId={issue.id}
          issueKey={issue.key}
          defaultTitle={issue.title}
          onCloned={onSelectIssueKey}
          onError={setErrorBanner}
        />
      )}

      {moveDialogOpen && (
        <MoveIssueDialog
          key={issue.id}
          open={moveDialogOpen}
          onClose={() => setMoveDialogOpen(false)}
          workspaceId={workspaceId}
          projectId={projectId}
          issueId={issue.id}
          issueKey={issue.key}
          otherProjects={otherProjects}
          onMoved={onMoved}
          onError={setErrorBanner}
        />
      )}

      {deleteDialogOpen && (
        <DeleteIssueDialog
          open={deleteDialogOpen}
          onClose={() => setDeleteDialogOpen(false)}
          workspaceId={workspaceId}
          projectId={projectId}
          issueId={issue.id}
          issueKey={issue.key}
          onDeleted={onDeleted}
          onError={setErrorBanner}
        />
      )}
    </Box>
  );
}
