'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { AppCard } from '@/components/ui/AppCard';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { DEFAULT_ROLE_KEYS } from '@/lib/config/constants';
import { useAppDispatch } from '@/store';
import {
  useGetOrganizationMembersQuery,
  useGetOrganizationsQuery,
  useGetWorkspaceContextQuery,
  useUpdateOrganizationMemberRoleMutation,
  useUpdateOrganizationMutation,
  useUpdateWorkspaceMutation,
  type OrganizationSummaryDto,
  type WorkspaceContextDto,
} from '@/store/api/workspaceApi';
import { enqueueToast } from '@/store/slices/uiSlice';

function WorkspaceSettingsForm({
  workspaceSlug,
  context,
}: {
  workspaceSlug: string;
  context: WorkspaceContextDto;
}) {
  const dispatch = useAppDispatch();
  const [updateWorkspace, { isLoading: savingWs }] = useUpdateWorkspaceMutation();

  const [wsName, setWsName] = React.useState(context.workspace.name);
  const [wsDescription, setWsDescription] = React.useState(context.workspace.description ?? '');
  const [wsTimezone, setWsTimezone] = React.useState(context.workspace.settings.timezone);
  const [wsVisibility, setWsVisibility] = React.useState<'private' | 'organization'>(
    context.workspace.settings.visibility,
  );
  const [wsDefaultRole, setWsDefaultRole] = React.useState(
    context.workspace.settings.defaultRoleKey,
  );

  const handleSaveWorkspace = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateWorkspace({
        workspaceId: workspaceSlug,
        body: {
          name: wsName.trim(),
          description: wsDescription.trim(),
          settings: {
            timezone: wsTimezone.trim(),
            visibility: wsVisibility,
            defaultRoleKey: wsDefaultRole,
          },
        },
      }).unwrap();
      dispatch(enqueueToast({ message: 'Workspace settings saved', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to save workspace settings'),
          severity: 'error',
        }),
      );
    }
  };

  return (
    <AppCard title="Workspace Settings" subtitle={`Slug: ${context.workspace.slug}`}>
      <form onSubmit={handleSaveWorkspace}>
        <Stack spacing={2}>
          <TextField
            label="Workspace name"
            value={wsName}
            onChange={(e) => setWsName(e.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Description"
            value={wsDescription}
            onChange={(e) => setWsDescription(e.target.value)}
            multiline
            rows={2}
            fullWidth
          />
          <TextField
            label="Timezone"
            value={wsTimezone}
            onChange={(e) => setWsTimezone(e.target.value)}
            fullWidth
          />
          <TextField
            select
            label="Visibility"
            value={wsVisibility}
            onChange={(e) => setWsVisibility(e.target.value as 'private' | 'organization')}
            fullWidth
          >
            <MenuItem value="organization">Organization members</MenuItem>
            <MenuItem value="private">Private (invited only)</MenuItem>
          </TextField>
          <TextField
            select
            label="Default member role"
            value={wsDefaultRole}
            onChange={(e) => setWsDefaultRole(e.target.value)}
            fullWidth
          >
            {DEFAULT_ROLE_KEYS.filter(
              (key) => key !== 'super_admin' && key !== 'organization_admin',
            ).map((key) => (
              <MenuItem key={key} value={key}>
                {key}
              </MenuItem>
            ))}
          </TextField>
          <Button type="submit" variant="contained" disabled={savingWs}>
            {savingWs ? 'Saving...' : 'Save workspace'}
          </Button>
        </Stack>
      </form>
    </AppCard>
  );
}

function OrganizationSettingsForm({ org }: { org: OrganizationSummaryDto }) {
  const dispatch = useAppDispatch();
  const [updateOrganization, { isLoading: savingOrg }] = useUpdateOrganizationMutation();

  const [orgName, setOrgName] = React.useState(org.name);
  const [orgAllowGoogle, setOrgAllowGoogle] = React.useState(org.settings.allowGoogleAuth);

  const handleSaveOrg = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateOrganization({
        orgId: org.id,
        body: {
          name: orgName.trim(),
          settings: {
            allowGoogleAuth: orgAllowGoogle,
          },
        },
      }).unwrap();
      dispatch(enqueueToast({ message: 'Organization settings saved', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to save organization settings'),
          severity: 'error',
        }),
      );
    }
  };

  return (
    <AppCard title="Organization Settings" subtitle={`Organization: ${org.name}`}>
      <form onSubmit={handleSaveOrg}>
        <Stack spacing={2}>
          <TextField
            label="Organization name"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            required
            fullWidth
          />
          <FormControlLabel
            control={
              <Switch
                checked={orgAllowGoogle}
                onChange={(e) => setOrgAllowGoogle(e.target.checked)}
              />
            }
            label="Allow Google OAuth sign-in"
          />
          <Button type="submit" variant="outlined" disabled={savingOrg}>
            {savingOrg ? 'Saving...' : 'Save organization'}
          </Button>
        </Stack>
      </form>
    </AppCard>
  );
}

function OrganizationMembersCard({ orgId }: { orgId: string }) {
  const dispatch = useAppDispatch();
  const { data: members = [] } = useGetOrganizationMembersQuery(orgId);
  const [updateOrgRole] = useUpdateOrganizationMemberRoleMutation();

  return (
    <AppCard title="Organization Administrators & Members" noPadding>
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Member</TableCell>
              <TableCell>Organization Role</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.id}>
                <TableCell>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {member.user?.name ?? member.userId}
                    </Typography>
                    {member.isOwner ? <Chip label="Owner" size="small" color="primary" /> : null}
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    {member.user?.email}
                  </Typography>
                </TableCell>
                <TableCell>
                  <TextField
                    select
                    size="small"
                    value={member.roleKey}
                    disabled={member.isOwner}
                    sx={{ minWidth: { xs: 140, sm: 170 } }}
                    onChange={async (e) => {
                      try {
                        await updateOrgRole({
                          orgId,
                          memberId: member.id,
                          roleKey: e.target.value,
                        }).unwrap();
                        dispatch(
                          enqueueToast({
                            message: 'Organization role updated',
                            severity: 'success',
                          }),
                        );
                      } catch (err) {
                        dispatch(
                          enqueueToast({
                            message: getApiErrorMessage(err, 'Unable to update organization role'),
                            severity: 'error',
                          }),
                        );
                      }
                    }}
                  >
                    {DEFAULT_ROLE_KEYS.filter((k) => k !== 'super_admin').map((key) => (
                      <MenuItem key={key} value={key}>
                        {key}
                      </MenuItem>
                    ))}
                  </TextField>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </AppCard>
  );
}

function WorkspaceSettingsContent() {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();

  const { data: context, isLoading } = useGetWorkspaceContextQuery(workspaceSlug);
  const { data: organizations = [] } = useGetOrganizationsQuery();
  const currentOrg = organizations.find((o) => o.id === context?.organization.id);

  return (
    <WorkspaceShell
      workspaceSlug={workspaceSlug}
      breadcrumbs={[
        { label: context?.workspace.name ?? workspaceSlug, href: `/${workspaceSlug}` },
        { label: 'Settings' },
      ]}
    >
      <PageHeader
        title="Workspace & Organization Settings"
        subtitle="Configure tenant defaults, visibility, and organization policies."
      />

      {isLoading || !context ? (
        <LoadingSkeleton variant="card" count={2} />
      ) : (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 6 }}>
            <PermissionGate permissions={context.permissions} require="workspace:manage">
              <WorkspaceSettingsForm
                key={context.workspace.id}
                workspaceSlug={workspaceSlug}
                context={context}
              />
            </PermissionGate>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <PermissionGate permissions={context.permissions} require="org:manage">
              {currentOrg ? (
                <Stack spacing={2.5}>
                  <OrganizationSettingsForm key={currentOrg.id} org={currentOrg} />
                  <OrganizationMembersCard orgId={currentOrg.id} />
                </Stack>
              ) : null}
            </PermissionGate>
          </Grid>
        </Grid>
      )}
    </WorkspaceShell>
  );
}

export default function WorkspaceSettingsPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="card" count={2} />}>
      <WorkspaceSettingsContent />
    </React.Suspense>
  );
}
