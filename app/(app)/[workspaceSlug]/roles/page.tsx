'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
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
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { AppCard } from '@/components/ui/AppCard';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { ALL_PERMISSIONS, type Permission } from '@/lib/config/permissions';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { useAppDispatch } from '@/store';
import {
  useCreateWorkspaceRoleMutation,
  useDeleteWorkspaceRoleMutation,
  useGetWorkspaceContextQuery,
  useGetWorkspaceRolesQuery,
  useUpdateWorkspaceRoleMutation,
  type RoleDto,
} from '@/store/api/workspaceApi';
import { enqueueToast } from '@/store/slices/uiSlice';

function RoleFormDialog({
  open,
  workspaceSlug,
  editingRole,
  maxRank,
  onClose,
}: {
  open: boolean;
  workspaceSlug: string;
  editingRole: RoleDto | null;
  maxRank: number;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const [createRole, { isLoading: creating }] = useCreateWorkspaceRoleMutation();
  const [updateRole, { isLoading: updating }] = useUpdateWorkspaceRoleMutation();

  const [roleName, setRoleName] = React.useState(editingRole?.name ?? '');
  const [roleDescription, setRoleDescription] = React.useState(editingRole?.description ?? '');
  const [rank, setRank] = React.useState(
    editingRole?.rank ?? Math.min(35, Math.max(1, maxRank - 1)),
  );
  const [selectedPermissions, setSelectedPermissions] = React.useState<Permission[]>(
    editingRole?.permissions ?? ['workspace:read', 'projects:read', 'issues:read'],
  );

  const busy = creating || updating;

  const togglePermission = (perm: Permission) => {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!roleName.trim() || selectedPermissions.length === 0) return;
    try {
      if (editingRole) {
        await updateRole({
          workspaceId: workspaceSlug,
          roleId: editingRole.id,
          body: {
            name: roleName.trim(),
            description: roleDescription.trim(),
            permissions: selectedPermissions,
            rank,
          },
        }).unwrap();
        dispatch(enqueueToast({ message: 'Custom role updated', severity: 'success' }));
      } else {
        await createRole({
          workspaceId: workspaceSlug,
          name: roleName.trim(),
          description: roleDescription.trim() || undefined,
          permissions: selectedPermissions,
          rank,
        }).unwrap();
        dispatch(enqueueToast({ message: 'Custom role created', severity: 'success' }));
      }
      onClose();
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to save custom role'),
          severity: 'error',
        }),
      );
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="md" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{editingRole ? 'Edit Custom Role' : 'Create Custom Role'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Role name"
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="Release Coordinator"
                required
                fullWidth
                autoFocus
              />
              <TextField
                label="Privilege rank (1-79)"
                type="number"
                slotProps={{ htmlInput: { min: 1, max: Math.min(79, maxRank) } }}
                value={rank}
                onChange={(e) => setRank(Number(e.target.value) || 1)}
                sx={{ minWidth: 160 }}
              />
            </Stack>
            <TextField
              label="Description"
              value={roleDescription}
              onChange={(e) => setRoleDescription(e.target.value)}
              fullWidth
            />
            <Typography variant="subtitle2">Permissions</Typography>
            <Grid container spacing={1}>
              {ALL_PERMISSIONS.map((perm) => (
                <Grid key={perm} size={{ xs: 12, sm: 6, md: 4 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={selectedPermissions.includes(perm)}
                        onChange={() => togglePermission(perm)}
                      />
                    }
                    label={<Typography variant="body2">{perm}</Typography>}
                  />
                </Grid>
              ))}
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={busy} color="inherit">
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={busy || selectedPermissions.length === 0}
          >
            {busy ? 'Saving...' : editingRole ? 'Save changes' : 'Create role'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function WorkspaceRolesContent() {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const dispatch = useAppDispatch();

  const { data: context } = useGetWorkspaceContextQuery(workspaceSlug);
  const { can } = usePermissions(context?.permissions);
  const canManageRoles = can('roles:manage');

  const { data: roles = [], isLoading } = useGetWorkspaceRolesQuery(workspaceSlug);
  const [deleteRole, { isLoading: deleting }] = useDeleteWorkspaceRoleMutation();

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingRole, setEditingRole] = React.useState<RoleDto | null>(null);
  const [roleToDelete, setRoleToDelete] = React.useState<RoleDto | null>(null);

  const handleDelete = async () => {
    if (!roleToDelete) return;
    try {
      await deleteRole({ workspaceId: workspaceSlug, roleId: roleToDelete.id }).unwrap();
      setRoleToDelete(null);
      dispatch(enqueueToast({ message: 'Custom role deleted', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to delete role'),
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
        { label: 'Roles & RBAC' },
      ]}
    >
      <PageHeader
        title="Roles & Permissions"
        subtitle="Inspect default system roles and define workspace-specific custom RBAC roles."
        actions={
          <PermissionGate permissions={context?.permissions ?? []} require="roles:manage">
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon fontSize="small" />}
              onClick={() => {
                setEditingRole(null);
                setDialogOpen(true);
              }}
            >
              Create custom role
            </Button>
          </PermissionGate>
        }
      />

      {isLoading ? (
        <LoadingSkeleton variant="card" count={4} />
      ) : (
        <Grid container spacing={2.5}>
          {roles.map((role) => (
            <Grid key={role.id} size={{ xs: 12, md: 6 }}>
              <AppCard
                title={role.name}
                subtitle={role.description || `Key: ${role.key} · Rank ${role.rank}`}
                action={
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <Chip
                      label={role.isSystem ? 'System' : 'Custom'}
                      size="small"
                      color={role.isSystem ? 'default' : 'primary'}
                      variant="outlined"
                    />
                    {!role.isSystem && canManageRoles ? (
                      <>
                        <Tooltip title="Edit role">
                          <IconButton
                            size="small"
                            aria-label={`Edit ${role.name}`}
                            onClick={() => {
                              setEditingRole(role);
                              setDialogOpen(true);
                            }}
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete role">
                          <IconButton
                            size="small"
                            color="error"
                            aria-label={`Delete ${role.name}`}
                            onClick={() => setRoleToDelete(role)}
                          >
                            <DeleteOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </>
                    ) : null}
                  </Stack>
                }
              >
                <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {role.permissions.map((perm) => (
                    <Chip key={perm} label={perm} size="small" variant="outlined" />
                  ))}
                </Stack>
              </AppCard>
            </Grid>
          ))}
        </Grid>
      )}

      {dialogOpen ? (
        <RoleFormDialog
          key={editingRole?.id ?? 'new-role'}
          open={dialogOpen}
          workspaceSlug={workspaceSlug}
          editingRole={editingRole}
          maxRank={context?.rank ?? 40}
          onClose={() => {
            setDialogOpen(false);
            setEditingRole(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(roleToDelete)}
        title="Delete custom role?"
        description={`Delete "${roleToDelete?.name ?? ''}"? Members must be reassigned first.`}
        confirmText="Delete"
        destructive
        loading={deleting}
        onCancel={() => setRoleToDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </WorkspaceShell>
  );
}

export default function WorkspaceRolesPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="card" count={4} />}>
      <WorkspaceRolesContent />
    </React.Suspense>
  );
}
