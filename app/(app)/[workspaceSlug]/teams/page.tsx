'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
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
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { useAppDispatch } from '@/store';
import {
  useCreateTeamMutation,
  useDeleteTeamMutation,
  useGetWorkspaceContextQuery,
  useGetWorkspaceMembersQuery,
  useGetWorkspaceTeamsQuery,
  useUpdateTeamMutation,
  type TeamDto,
  type WorkspaceMemberDto,
} from '@/store/api/workspaceApi';
import { enqueueToast } from '@/store/slices/uiSlice';

function TeamFormDialog({
  open,
  workspaceSlug,
  editingTeam,
  members,
  onClose,
}: {
  open: boolean;
  workspaceSlug: string;
  editingTeam: TeamDto | null;
  members: WorkspaceMemberDto[];
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const [createTeam, { isLoading: creating }] = useCreateTeamMutation();
  const [updateTeam, { isLoading: updating }] = useUpdateTeamMutation();

  const [name, setName] = React.useState(editingTeam?.name ?? '');
  const [description, setDescription] = React.useState(editingTeam?.description ?? '');
  const [leadId, setLeadId] = React.useState(
    editingTeam?.lead?.id ?? editingTeam?.lead?._id ?? '',
  );
  const [selectedMembers, setSelectedMembers] = React.useState<string[]>(
    editingTeam?.memberIds ?? [],
  );

  const busy = creating || updating;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      if (editingTeam) {
        await updateTeam({
          workspaceId: workspaceSlug,
          teamId: editingTeam.id,
          body: {
            name: name.trim(),
            description: description.trim(),
            leadId: leadId || null,
            memberIds: selectedMembers,
          },
        }).unwrap();
        dispatch(enqueueToast({ message: 'Team updated', severity: 'success' }));
      } else {
        await createTeam({
          workspaceId: workspaceSlug,
          name: name.trim(),
          description: description.trim() || undefined,
          leadId: leadId || null,
          memberIds: selectedMembers,
        }).unwrap();
        dispatch(enqueueToast({ message: 'Team created', severity: 'success' }));
      }
      onClose();
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to save team'),
          severity: 'error',
        }),
      );
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{editingTeam ? 'Edit Team' : 'Create Team'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Team name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              fullWidth
              autoFocus
            />
            <TextField
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              fullWidth
              multiline
              rows={2}
            />
            <TextField
              select
              label="Team lead (optional)"
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
              fullWidth
            >
              <MenuItem value="">None</MenuItem>
              {members.map((m) => (
                <MenuItem key={m.userId} value={m.userId}>
                  {m.user?.name ?? m.userId}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Members"
              slotProps={{ select: { multiple: true } }}
              value={selectedMembers}
              onChange={(e) =>
                setSelectedMembers(
                  typeof e.target.value === 'string'
                    ? e.target.value.split(',')
                    : (e.target.value as string[]),
                )
              }
              fullWidth
            >
              {members.map((m) => (
                <MenuItem key={m.userId} value={m.userId}>
                  {m.user?.name ?? m.userId}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={busy} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {busy ? 'Saving...' : editingTeam ? 'Save changes' : 'Create team'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function WorkspaceTeamsContent() {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const dispatch = useAppDispatch();

  const { data: context } = useGetWorkspaceContextQuery(workspaceSlug);
  const { can } = usePermissions(context?.permissions);
  const canManageTeams = can('teams:manage');

  const { data: teams = [], isLoading } = useGetWorkspaceTeamsQuery(workspaceSlug);
  const { data: membersData } = useGetWorkspaceMembersQuery({
    workspaceId: workspaceSlug,
    limit: 100,
  });
  const [deleteTeam, { isLoading: deleting }] = useDeleteTeamMutation();

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingTeam, setEditingTeam] = React.useState<TeamDto | null>(null);
  const [teamToDelete, setTeamToDelete] = React.useState<TeamDto | null>(null);

  const members = membersData?.items ?? [];

  const handleDelete = async () => {
    if (!teamToDelete) return;
    try {
      await deleteTeam({ workspaceId: workspaceSlug, teamId: teamToDelete.id }).unwrap();
      setTeamToDelete(null);
      dispatch(enqueueToast({ message: 'Team deleted', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to delete team'),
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
        { label: 'Teams' },
      ]}
    >
      <PageHeader
        title="Workspace Teams"
        subtitle="Organize workspace members into functional delivery teams."
        actions={
          <PermissionGate permissions={context?.permissions ?? []} require="teams:manage">
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon fontSize="small" />}
              onClick={() => {
                setEditingTeam(null);
                setDialogOpen(true);
              }}
            >
              Create team
            </Button>
          </PermissionGate>
        }
      />

      {isLoading ? (
        <LoadingSkeleton variant="card" count={3} />
      ) : teams.length === 0 ? (
        <EmptyState
          title="No teams yet"
          description="Create a team to group engineers, designers, and QA leads."
        />
      ) : (
        <Grid container spacing={2.5}>
          {teams.map((team) => (
            <Grid key={team.id} size={{ xs: 12, md: 6 }}>
              <AppCard
                title={team.name}
                subtitle={team.lead ? `Lead: ${team.lead.name}` : 'No team lead assigned'}
                action={
                  canManageTeams ? (
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Edit team">
                        <IconButton
                          size="small"
                          aria-label={`Edit ${team.name}`}
                          onClick={() => {
                            setEditingTeam(team);
                            setDialogOpen(true);
                          }}
                        >
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete team">
                        <IconButton
                          size="small"
                          color="error"
                          aria-label={`Delete ${team.name}`}
                          onClick={() => setTeamToDelete(team)}
                        >
                          <DeleteOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  ) : null
                }
              >
                <Stack spacing={1.5}>
                  {team.description ? (
                    <Typography variant="body2" color="text.secondary">
                      {team.description}
                    </Typography>
                  ) : null}
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {team.members.length === 0 ? (
                      <Typography variant="caption" color="text.secondary">
                        No members assigned
                      </Typography>
                    ) : (
                      team.members.map((m) => (
                        <Chip key={m.id} label={m.name} size="small" variant="outlined" />
                      ))
                    )}
                  </Stack>
                </Stack>
              </AppCard>
            </Grid>
          ))}
        </Grid>
      )}

      {dialogOpen ? (
        <TeamFormDialog
          key={editingTeam?.id ?? 'new-team'}
          open={dialogOpen}
          workspaceSlug={workspaceSlug}
          editingTeam={editingTeam}
          members={members}
          onClose={() => {
            setDialogOpen(false);
            setEditingTeam(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(teamToDelete)}
        title="Delete team?"
        description={`Delete "${teamToDelete?.name ?? ''}"? Members remain in the workspace.`}
        confirmText="Delete"
        destructive
        loading={deleting}
        onCancel={() => setTeamToDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </WorkspaceShell>
  );
}

export default function WorkspaceTeamsPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="card" count={3} />}>
      <WorkspaceTeamsContent />
    </React.Suspense>
  );
}
