'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import PersonAddOutlinedIcon from '@mui/icons-material/PersonAddOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { PermissionOverridesDialog } from '@/components/features/rbac/PermissionOverridesDialog';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { AppCard } from '@/components/ui/AppCard';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { SearchInput } from '@/components/ui/SearchInput';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { useAppDispatch } from '@/store';
import {
  useGetWorkspaceContextQuery,
  useGetWorkspaceInvitationsQuery,
  useGetWorkspaceMembersQuery,
  useGetWorkspaceRolesQuery,
  useInviteWorkspaceMemberMutation,
  useRemoveWorkspaceMemberMutation,
  useRevokeWorkspaceInvitationMutation,
  useUpdateWorkspaceMemberMutation,
  type WorkspaceMemberDto,
} from '@/store/api/workspaceApi';
import { enqueueToast } from '@/store/slices/uiSlice';

function WorkspaceMembersContent() {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const dispatch = useAppDispatch();

  const [search, setSearch] = React.useState('');
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteRoleKey, setInviteRoleKey] = React.useState('developer');
  const [lastInviteLink, setLastInviteLink] = React.useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = React.useState<WorkspaceMemberDto | null>(null);
  const [overrideTarget, setOverrideTarget] = React.useState<WorkspaceMemberDto | null>(null);

  const { data: context } = useGetWorkspaceContextQuery(workspaceSlug);
  const { can } = usePermissions(context?.permissions);
  const canManageMembers = can('workspace:members:manage');

  const { data: membersResult, isLoading } = useGetWorkspaceMembersQuery({
    workspaceId: workspaceSlug,
    search: search.trim() || undefined,
  });
  const { data: roles = [] } = useGetWorkspaceRolesQuery(workspaceSlug);
  const { data: invitations = [] } = useGetWorkspaceInvitationsQuery(workspaceSlug, {
    skip: !canManageMembers,
  });

  const [inviteMember, { isLoading: inviting }] = useInviteWorkspaceMemberMutation();
  const [updateMember, { isLoading: updatingMember }] = useUpdateWorkspaceMemberMutation();
  const [removeMember, { isLoading: removing }] = useRemoveWorkspaceMemberMutation();
  const [revokeInvitation] = useRevokeWorkspaceInvitationMutation();

  const handleInviteSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inviteEmail.trim()) return;
    try {
      const selectedRole = roles.find((r) => r.key === inviteRoleKey);
      const res = await inviteMember({
        workspaceId: workspaceSlug,
        email: inviteEmail.trim(),
        roleKey: inviteRoleKey,
        customRoleId: selectedRole && !selectedRole.isSystem ? selectedRole.id : null,
      }).unwrap();
      setInviteEmail('');
      setInviteOpen(false);
      setLastInviteLink(res.invitePath);
      dispatch(
        enqueueToast({
          message: 'Invite link generated — share it directly with your teammate',
          severity: 'success',
        }),
      );
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to send invitation'),
          severity: 'error',
        }),
      );
    }
  };

  const handleRoleChange = async (member: WorkspaceMemberDto, nextRoleKey: string) => {
    const selectedRole = roles.find((r) => r.key === nextRoleKey);
    try {
      await updateMember({
        workspaceId: workspaceSlug,
        memberId: member.id,
        body: {
          roleKey: nextRoleKey,
          customRoleId: selectedRole && !selectedRole.isSystem ? selectedRole.id : null,
        },
      }).unwrap();
      dispatch(enqueueToast({ message: 'Member role updated', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to update role'),
          severity: 'error',
        }),
      );
    }
  };

  const handleConfirmRemove = async () => {
    if (!memberToRemove) return;
    try {
      await removeMember({ workspaceId: workspaceSlug, memberId: memberToRemove.id }).unwrap();
      setMemberToRemove(null);
      dispatch(enqueueToast({ message: 'Member removed from workspace', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to remove member'),
          severity: 'error',
        }),
      );
    }
  };

  const members = membersResult?.items ?? [];
  const pendingInvitations = invitations.filter((i) => i.status === 'pending');

  return (
    <WorkspaceShell
      workspaceSlug={workspaceSlug}
      breadcrumbs={[
        { label: context?.workspace.name ?? workspaceSlug, href: `/${workspaceSlug}` },
        { label: 'Members' },
      ]}
    >
      <PageHeader
        title="Workspace Members"
        subtitle="Manage team access, roles, and email invitations."
        actions={
          <PermissionGate permissions={context?.permissions ?? []} require="workspace:members:manage">
            <Button
              variant="contained"
              size="small"
              startIcon={<PersonAddOutlinedIcon fontSize="small" />}
              onClick={() => setInviteOpen(true)}
            >
              Invite member
            </Button>
          </PermissionGate>
        }
      />

      <Stack spacing={2.5}>
        {lastInviteLink ? (
          <Alert
            severity="success"
            onClose={() => setLastInviteLink(null)}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  const fullUrl = `${window.location.origin}${lastInviteLink}`;
                  void navigator.clipboard?.writeText(fullUrl);
                  dispatch(enqueueToast({ message: 'Invite link copied', severity: 'info' }));
                }}
              >
                Copy link
              </Button>
            }
          >
            Share this invitation link: <strong>{lastInviteLink}</strong>
          </Alert>
        ) : null}

        <AppCard
          title="Active Members"
          action={
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Filter members..."
              sx={{ width: { xs: '100%', sm: 240 } }}
            />
          }
          noPadding
        >
          {isLoading ? (
            <Stack sx={{ p: 2 }}>
              <LoadingSkeleton variant="table" count={4} />
            </Stack>
          ) : members.length === 0 ? (
            <Stack sx={{ p: 2 }}>
              <EmptyState title="No members found" description="Try adjusting your search query." />
            </Stack>
          ) : (
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>User</TableCell>
                    <TableCell>Availability</TableCell>
                    <TableCell>Role</TableCell>
                    {canManageMembers ? <TableCell align="right">Actions</TableCell> : null}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {member.user?.name ?? 'Unknown User'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {member.user?.email}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={member.user?.availability ?? 'offline'}
                          size="small"
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        {canManageMembers ? (
                          <TextField
                            select
                            size="small"
                            value={member.roleKey}
                            onChange={(e) => void handleRoleChange(member, e.target.value)}
                            sx={{ minWidth: { xs: 140, sm: 180 } }}
                          >
                            {roles.map((role) => (
                              <MenuItem key={role.id} value={role.key}>
                                {role.name}
                              </MenuItem>
                            ))}
                          </TextField>
                        ) : (
                          <Chip label={member.roleName} size="small" />
                        )}
                      </TableCell>
                      {canManageMembers ? (
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Tooltip title="Permission overrides">
                            <IconButton
                              size="small"
                              aria-label={`Overrides for ${member.user?.name ?? 'member'}`}
                              onClick={() => setOverrideTarget(member)}
                            >
                              <SecurityOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Remove member">
                            <IconButton
                              size="small"
                              color="error"
                              aria-label={`Remove ${member.user?.name ?? 'member'}`}
                              onClick={() => setMemberToRemove(member)}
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
          )}
        </AppCard>

        {canManageMembers ? (
          <AppCard title="Pending Invitations" noPadding>
            {pendingInvitations.length === 0 ? (
              <Stack sx={{ p: 2 }}>
              <EmptyState
                title="No pending invitations"
                description="Create an invite link to add teammates to this workspace."
              />
              </Stack>
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Email</TableCell>
                      <TableCell>Role</TableCell>
                      <TableCell>Expires</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pendingInvitations.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell>{inv.email}</TableCell>
                        <TableCell>
                          <Chip label={inv.roleKey} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          {new Date(inv.expiresAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            color="error"
                            onClick={() =>
                              void revokeInvitation({
                                workspaceId: workspaceSlug,
                                invitationId: inv.id,
                              })
                            }
                          >
                            Revoke
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </AppCard>
        ) : null}
      </Stack>

      <Dialog open={inviteOpen} onClose={() => setInviteOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleInviteSubmit}>
          <DialogTitle>Create Invitation Link</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                label="Teammate email"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                fullWidth
                autoFocus
                helperText="Generates a shareable invite link for this email address."
              />
              <TextField
                select
                label="Role"
                value={inviteRoleKey}
                onChange={(e) => setInviteRoleKey(e.target.value)}
                fullWidth
              >
                {roles
                  .filter((role) => role.rank <= (context?.rank ?? 0))
                  .map((role) => (
                    <MenuItem key={role.id} value={role.key}>
                      {role.name}
                    </MenuItem>
                  ))}
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setInviteOpen(false)} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={inviting}>
              {inviting ? 'Generating...' : 'Generate invite link'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove workspace member?"
        description={`Remove ${memberToRemove?.user?.name ?? 'this user'} from ${context?.workspace.name ?? 'the workspace'}?`}
        confirmText="Remove"
        destructive
        loading={removing}
        onCancel={() => setMemberToRemove(null)}
        onConfirm={() => void handleConfirmRemove()}
      />

      {overrideTarget ? (
        <PermissionOverridesDialog
          key={overrideTarget.id}
          open={Boolean(overrideTarget)}
          memberName={overrideTarget.user?.name ?? overrideTarget.userId}
          initialAllow={overrideTarget.permissionOverrides.allow}
          initialDeny={overrideTarget.permissionOverrides.deny}
          saving={updatingMember}
          onClose={() => setOverrideTarget(null)}
          onSave={async (overrides) => {
            try {
              await updateMember({
                workspaceId: workspaceSlug,
                memberId: overrideTarget.id,
                body: { permissionOverrides: overrides },
              }).unwrap();
              setOverrideTarget(null);
              dispatch(enqueueToast({ message: 'Permission overrides saved', severity: 'success' }));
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
    </WorkspaceShell>
  );
}

export default function WorkspaceMembersPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="table" count={4} />}>
      <WorkspaceMembersContent />
    </React.Suspense>
  );
}
