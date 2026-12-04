'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { AppShell, type AppNavItem } from '@/components/layout/AppShell';
import type { BreadcrumbItem } from '@/components/layout/BreadcrumbsNav';
import type { CommandPaletteItem } from '@/components/layout/CommandPalette';
import { UserProfileMenu } from '@/components/layout/UserProfileMenu';
import { WorkspaceSwitcher } from '@/components/layout/WorkspaceSwitcher';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { usePermissions } from '@/lib/hooks/usePermissions';
import { useAppDispatch } from '@/store';
import { useGetProjectsQuery, useGetWorkspaceContextQuery } from '@/store/api';
import { setActiveWorkspaceSlug } from '@/store/slices/uiSlice';

export interface WorkspaceShellProps {
  workspaceSlug: string;
  breadcrumbs?: BreadcrumbItem[];
  children: React.ReactNode;
}

/**
 * Authenticated multi-tenant workspace shell resolving workspace context and RBAC navigation.
 */
export function WorkspaceShell({ workspaceSlug, breadcrumbs, children }: WorkspaceShellProps) {
  const { status } = useSession();
  const dispatch = useAppDispatch();
  const {
    data: context,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetWorkspaceContextQuery(workspaceSlug, { skip: status !== 'authenticated' });
  const { data: projectsData } = useGetProjectsQuery(
    { workspaceId: workspaceSlug, limit: 20 },
    { skip: status !== 'authenticated' },
  );

  const { can } = usePermissions(context?.permissions);
  const primaryProject = projectsData?.items?.[0];

  React.useEffect(() => {
    if (context?.workspace.slug) {
      dispatch(setActiveWorkspaceSlug(context.workspace.slug));
    }
  }, [context?.workspace.slug, dispatch]);

  const navItems = React.useMemo<AppNavItem[]>(() => {
    const base = `/${workspaceSlug}`;
    const items: AppNavItem[] = [
      {
        id: 'dashboard',
        label: 'Dashboard',
        href: base,
        icon: <DashboardOutlinedIcon fontSize="small" />,
      },
      ...(primaryProject
        ? [
            {
              id: 'sprint-boards',
              label: 'Sprint Boards',
              href: `${base}/projects/${primaryProject.key}/board`,
              icon: <ViewKanbanOutlinedIcon fontSize="small" />,
              badge: primaryProject.key,
            },
          ]
        : []),
      {
        id: 'projects',
        label: 'Projects',
        href: `${base}/projects`,
        icon: <FolderOutlinedIcon fontSize="small" />,
      },
      {
        id: 'members',
        label: 'Members',
        href: `${base}/members`,
        icon: <GroupOutlinedIcon fontSize="small" />,
      },
      {
        id: 'teams',
        label: 'Teams',
        href: `${base}/teams`,
        icon: <GroupsOutlinedIcon fontSize="small" />,
      },
      {
        id: 'roles',
        label: 'Roles & RBAC',
        href: `${base}/roles`,
        icon: <AdminPanelSettingsOutlinedIcon fontSize="small" />,
      },
    ];

    if (can('workspace:activity:view')) {
      items.push({
        id: 'activity',
        label: 'Activity Log',
        href: `${base}/activity`,
        icon: <HistoryOutlinedIcon fontSize="small" />,
      });
    }

    if (can('workspace:manage') || can('org:manage')) {
      items.push({
        id: 'settings',
        label: 'Settings',
        href: `${base}/settings`,
        icon: <SettingsOutlinedIcon fontSize="small" />,
      });
    }

    return items;
  }, [can, primaryProject, workspaceSlug]);

  const commandItems = React.useMemo<CommandPaletteItem[]>(
    () => [
      ...navItems.map((item) => ({
        id: `ws-nav-${item.id}`,
        label: item.label,
        description: `Navigate to ${item.label} in ${context?.workspace.name ?? workspaceSlug}`,
        keywords: [item.label.toLowerCase(), workspaceSlug],
        icon: item.icon,
        href: item.href,
      })),
      ...(projectsData?.items ?? []).map((proj) => ({
        id: `ws-board-${proj.id}`,
        label: `Sprint Board · ${proj.key}`,
        description: `Open board for ${proj.name}`,
        keywords: ['board', 'sprint', proj.key.toLowerCase(), proj.name.toLowerCase()],
        icon: <ViewKanbanOutlinedIcon fontSize="small" />,
        href: `/${workspaceSlug}/projects/${proj.key}/board`,
      })),
      {
        id: 'ws-nav-profile',
        label: 'Profile & Account Settings',
        description: 'Manage your profile, availability, and password',
        keywords: ['profile', 'account', 'password', 'availability'],
        icon: <PersonOutlinedIcon fontSize="small" />,
        href: '/settings/profile',
      },
    ],
    [context?.workspace.name, navItems, projectsData?.items, workspaceSlug],
  );

  if (status === 'loading' || (status === 'authenticated' && isLoading)) {
    return (
      <AppShell navItems={navItems}>
        <LoadingSkeleton variant="card" count={3} />
      </AppShell>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <AppShell navItems={[]}>
        <Stack spacing={2} sx={{ maxWidth: 480, mx: 'auto', mt: 6 }}>
          <ErrorState
            title="Authentication required"
            message="Please sign in to access this workspace."
          />
          <Button
            component={Link}
            href={`/login?callbackUrl=${encodeURIComponent(`/${workspaceSlug}`)}`}
            variant="contained"
          >
            Sign in
          </Button>
        </Stack>
      </AppShell>
    );
  }

  if (isError || !context) {
    return (
      <AppShell navItems={[]}>
        <ErrorState
          title="Workspace unavailable"
          message={getApiErrorMessage(error, 'You do not have access to this workspace.')}
          onRetry={() => void refetch()}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      navItems={navItems}
      breadcrumbs={
        breadcrumbs ?? [
          { label: context.organization.name },
          { label: context.workspace.name },
        ]
      }
      workspaceSlot={<WorkspaceSwitcher activeSlug={context.workspace.slug} />}
      topBarActions={<UserProfileMenu />}
      commandItems={commandItems}
    >
      {children}
    </AppShell>
  );
}
