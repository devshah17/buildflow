'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import CorporateFareOutlinedIcon from '@mui/icons-material/CorporateFareOutlined';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useAppDispatch } from '@/store';
import {
  useCreateOrganizationMutation,
  useCreateWorkspaceMutation,
  useGetOrganizationsQuery,
  useGetWorkspacesQuery,
  useSwitchWorkspaceMutation,
} from '@/store/api/workspaceApi';
import { enqueueToast, setActiveWorkspaceSlug } from '@/store/slices/uiSlice';

export interface WorkspaceSwitcherProps {
  activeSlug: string;
}

/**
 * Sidebar workspace switcher supporting multi-organization workspaces and creation modals.
 */
export function WorkspaceSwitcher({ activeSlug }: WorkspaceSwitcherProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: workspaces = [] } = useGetWorkspacesQuery();
  const { data: organizations = [] } = useGetOrganizationsQuery();
  const [switchWorkspace] = useSwitchWorkspaceMutation();
  const [createWorkspace, { isLoading: creatingWs }] = useCreateWorkspaceMutation();
  const [createOrganization, { isLoading: creatingOrg }] = useCreateOrganizationMutation();

  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);
  const [wsDialogOpen, setWsDialogOpen] = React.useState(false);
  const [orgDialogOpen, setOrgDialogOpen] = React.useState(false);
  const [wsName, setWsName] = React.useState('');
  const [selectedOrgId, setSelectedOrgId] = React.useState('');
  const [orgName, setOrgName] = React.useState('');

  const activeWorkspace = workspaces.find((w) => w.slug === activeSlug) ?? workspaces[0];
  const effectiveOrgId = selectedOrgId || organizations[0]?.id || '';

  const handleSelectWorkspace = async (slug: string) => {
    setAnchorEl(null);
    if (slug === activeSlug) return;
    try {
      await switchWorkspace(slug).unwrap();
      dispatch(setActiveWorkspaceSlug(slug));
      router.push(`/${slug}`);
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to switch workspace'),
          severity: 'error',
        }),
      );
    }
  };

  const handleCreateWorkspace = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!effectiveOrgId || !wsName.trim()) return;
    try {
      const created = await createWorkspace({
        organizationId: effectiveOrgId,
        name: wsName.trim(),
      }).unwrap();
      setWsName('');
      setWsDialogOpen(false);
      dispatch(enqueueToast({ message: `Workspace "${created.name}" created`, severity: 'success' }));
      dispatch(setActiveWorkspaceSlug(created.slug));
      router.push(`/${created.slug}`);
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to create workspace'),
          severity: 'error',
        }),
      );
    }
  };

  const handleCreateOrganization = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!orgName.trim()) return;
    try {
      const created = await createOrganization({ name: orgName.trim() }).unwrap();
      setOrgName('');
      setOrgDialogOpen(false);
      dispatch(
        enqueueToast({
          message: `Organization "${created.organization.name}" created`,
          severity: 'success',
        }),
      );
      dispatch(setActiveWorkspaceSlug(created.defaultWorkspace.slug));
      router.push(`/${created.defaultWorkspace.slug}`);
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to create organization'),
          severity: 'error',
        }),
      );
    }
  };

  return (
    <>
      <Button
        fullWidth
        variant="outlined"
        color="inherit"
        onClick={(e) => setAnchorEl(e.currentTarget)}
        endIcon={<UnfoldMoreIcon fontSize="small" />}
        sx={{
          justifyContent: 'space-between',
          borderRadius: '14px',
          borderColor: 'divider',
          px: 1.75,
          py: 1,
          textAlign: 'left',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
            {activeWorkspace?.name ?? activeSlug}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            {activeWorkspace?.organization.name ?? 'Organization'}
          </Typography>
        </Box>
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        slotProps={{ paper: { sx: { width: 260 } } }}
      >
        {workspaces.map((ws) => (
          <MenuItem
            key={ws.id}
            selected={ws.slug === activeSlug}
            onClick={() => void handleSelectWorkspace(ws.slug)}
          >
            <ListItemText
              primary={ws.name}
              secondary={ws.organization.name}
              slotProps={{
                primary: {
                  variant: 'body2',
                  sx: { fontWeight: ws.slug === activeSlug ? 600 : 400 },
                },
                secondary: { variant: 'caption' },
              }}
            />
            {ws.slug === activeSlug ? (
              <ListItemIcon sx={{ minWidth: 24, justifyContent: 'flex-end' }}>
                <CheckIcon fontSize="small" color="primary" />
              </ListItemIcon>
            ) : null}
          </MenuItem>
        ))}
        <Divider />
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            setWsDialogOpen(true);
          }}
        >
          <ListItemIcon>
            <AddIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="New workspace" />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            setOrgDialogOpen(true);
          }}
        >
          <ListItemIcon>
            <CorporateFareOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="New organization" />
        </MenuItem>
      </Menu>

      <Dialog open={wsDialogOpen} onClose={() => setWsDialogOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleCreateWorkspace}>
          <DialogTitle>Create Workspace</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                select
                label="Organization"
                value={effectiveOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                required
                fullWidth
              >
                {organizations.map((org) => (
                  <MenuItem key={org.id} value={org.id}>
                    {org.name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Workspace name"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                placeholder="Engineering"
                required
                fullWidth
                autoFocus
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setWsDialogOpen(false)} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={creatingWs}>
              {creatingWs ? 'Creating...' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={orgDialogOpen} onClose={() => setOrgDialogOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleCreateOrganization}>
          <DialogTitle>Create Organization</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                label="Organization name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Acme Corp"
                required
                fullWidth
                autoFocus
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOrgDialogOpen(false)} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={creatingOrg}>
              {creatingOrg ? 'Creating...' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
