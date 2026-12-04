'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { BreadcrumbsNav, type BreadcrumbItem } from '@/components/layout/BreadcrumbsNav';
import { CommandPalette, type CommandPaletteItem } from '@/components/layout/CommandPalette';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { APP_NAME } from '@/lib/config/constants';
import { useAppDispatch, useAppSelector } from '@/store';
import {
  setCommandPaletteOpen,
  setMobileSidebarOpen,
  toggleSidebarCollapsed,
} from '@/store/slices/uiSlice';

export const SIDEBAR_WIDTH_EXPANDED = 248;
export const SIDEBAR_WIDTH_COLLAPSED = 72;

export interface AppNavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
}

export interface AppShellProps {
  children: React.ReactNode;
  navItems: AppNavItem[];
  breadcrumbs?: BreadcrumbItem[];
  workspaceSlot?: React.ReactNode;
  topBarActions?: React.ReactNode;
  commandItems?: CommandPaletteItem[];
}

/**
 * Responsive application shell with collapsible sidebar, top bar, breadcrumbs, and command palette.
 */
export function AppShell({
  children,
  navItems,
  breadcrumbs,
  workspaceSlot,
  topBarActions,
  commandItems,
}: AppShellProps) {
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const sidebarCollapsed = useAppSelector((state) => state.ui.sidebarCollapsed);
  const mobileSidebarOpen = useAppSelector((state) => state.ui.mobileSidebarOpen);

  const drawerWidth = sidebarCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED;

  const renderNavList = (isCollapsed: boolean) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar
        sx={{
          px: isCollapsed ? 1.5 : 2,
          justifyContent: isCollapsed ? 'center' : 'space-between',
          minHeight: 60,
        }}
      >
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: '10px',
              bgcolor: 'text.primary',
              color: 'background.paper',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <LayersOutlinedIcon fontSize="small" />
          </Box>
          {!isCollapsed ? (
            <Typography variant="subtitle1" noWrap sx={{ fontWeight: 700 }}>
              {APP_NAME}
            </Typography>
          ) : null}
        </Stack>
        {!isCollapsed ? (
          <Tooltip title="Collapse sidebar">
            <IconButton
              size="small"
              onClick={() => dispatch(toggleSidebarCollapsed())}
              aria-label="Collapse sidebar"
              sx={{ display: { xs: 'none', md: 'inline-flex' } }}
            >
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : null}
      </Toolbar>

      <Divider />

      {workspaceSlot && !isCollapsed ? (
        <>
          <Box sx={{ p: 1.5 }}>{workspaceSlot}</Box>
          <Divider />
        </>
      ) : null}

      <List sx={{ px: 1, py: 1.5, flex: 1 }}>
        {(() => {
          const matchedHref = navItems
            .filter((item) =>
              item.href === '/'
                ? pathname === '/'
                : item.id === 'dashboard'
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`),
            )
            .sort((a, b) => b.href.length - a.href.length)[0]?.href;

          return navItems.map((item) => {
            const isActive = item.href === matchedHref;

            const button = (
            <ListItemButton
              key={item.id}
              component={Link}
              href={item.href}
              selected={isActive}
              onClick={() => dispatch(setMobileSidebarOpen(false))}
              sx={{
                borderRadius: '12px',
                mb: 0.5,
                justifyContent: isCollapsed ? 'center' : 'flex-start',
                px: isCollapsed ? 1.25 : 1.5,
                minHeight: 40,
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: isCollapsed ? 0 : 34,
                  color: isActive ? 'primary.main' : 'text.secondary',
                }}
              >
                {item.icon}
              </ListItemIcon>
              {!isCollapsed ? (
                <>
                  <ListItemText
                    primary={
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: isActive ? 600 : 500 }}
                        noWrap
                      >
                        {item.label}
                      </Typography>
                    }
                  />
                  {item.badge ? (
                    <Chip label={item.badge} size="small" color="primary" variant="outlined" />
                  ) : null}
                </>
              ) : null}
            </ListItemButton>
          );

          return isCollapsed ? (
            <Tooltip key={item.id} title={item.label} placement="right">
              {button}
            </Tooltip>
          ) : (
            button
          );
          });
        })()}
      </List>

      {isCollapsed ? (
        <Box sx={{ p: 1, display: { xs: 'none', md: 'flex' }, justifyContent: 'center' }}>
          <Tooltip title="Expand sidebar" placement="right">
            <IconButton
              size="small"
              onClick={() => dispatch(toggleSidebarCollapsed())}
              aria-label="Expand sidebar"
            >
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ) : null}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Drawer
        variant="temporary"
        open={mobileSidebarOpen}
        onClose={() => dispatch(setMobileSidebarOpen(false))}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH_EXPANDED },
        }}
      >
        {renderNavList(false)}
      </Drawer>

      <Drawer
        variant="permanent"
        open
        sx={{
          display: { xs: 'none', md: 'block' },
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            borderRight: 1,
            borderColor: 'divider',
            overflowX: 'hidden',
            backdropFilter: 'blur(20px) saturate(180%)',
          },
        }}
      >
        {renderNavList(sidebarCollapsed)}
      </Drawer>

      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AppBar
          position="sticky"
          color="inherit"
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Toolbar
            sx={{
              minHeight: { xs: 56, sm: 60 },
              px: { xs: 1.5, sm: 2.5 },
              gap: { xs: 1, sm: 1.5 },
              justifyContent: 'space-between',
            }}
          >
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
              <IconButton
                edge="start"
                onClick={() => dispatch(setMobileSidebarOpen(true))}
                aria-label="Open navigation menu"
                sx={{ display: { xs: 'inline-flex', md: 'none' }, flexShrink: 0 }}
              >
                <MenuIcon fontSize="small" />
              </IconButton>
              {breadcrumbs && breadcrumbs.length > 0 ? (
                <BreadcrumbsNav items={breadcrumbs} />
              ) : (
                <Typography variant="body2" color="text.secondary" noWrap>
                  Project &amp; Issue Management
                </Typography>
              )}
            </Stack>

            <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} sx={{ alignItems: 'center', flexShrink: 0 }}>
              <Button
                variant="outlined"
                color="inherit"
                size="small"
                startIcon={<SearchOutlinedIcon fontSize="small" />}
                onClick={() => dispatch(setCommandPaletteOpen(true))}
                aria-label="Open command palette"
                sx={{
                  color: 'text.secondary',
                  borderColor: 'divider',
                  minWidth: { xs: 36, sm: 180, md: 200 },
                  px: { xs: 1, sm: 1.5 },
                  justifyContent: { xs: 'center', sm: 'space-between' },
                  '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1 } },
                }}
              >
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                  Search or command...
                </Box>
                <Chip
                  label="⌘K"
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.7rem',
                    display: { xs: 'none', md: 'inline-flex' },
                  }}
                />
              </Button>
              {topBarActions}
              <ThemeToggle />
            </Stack>
          </Toolbar>
        </AppBar>

        <Box
          component="main"
          sx={{
            flex: 1,
            p: { xs: 1.5, sm: 2.5, lg: 3 },
            maxWidth: 1440,
            width: '100%',
            mx: 'auto',
            overflowX: 'clip',
          }}
        >
          {children}
        </Box>
      </Box>

      <CommandPalette items={commandItems} />
    </Box>
  );
}
