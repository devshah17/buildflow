'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useColorScheme } from '@mui/material/styles';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCommandPaletteOpen, toggleSidebarCollapsed } from '@/store/slices/uiSlice';
import { EmptyState } from '@/components/ui/EmptyState';

export interface CommandPaletteItem {
  id: string;
  label: string;
  description?: string;
  keywords?: string[];
  icon?: React.ReactNode;
  href?: string;
  onSelect?: () => void;
}

export interface CommandPaletteProps {
  items?: CommandPaletteItem[];
}

/**
 * Global keyboard-accessible command palette (Cmd/Ctrl+K) backed by Redux UI state.
 */
export function CommandPalette({ items = [] }: CommandPaletteProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => state.ui.commandPaletteOpen);
  const { mode, systemMode, setMode } = useColorScheme();
  const [query, setQuery] = React.useState('');

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        dispatch(setCommandPaletteOpen(!open));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch, open]);

  const resolvedMode = mode === 'system' ? systemMode : mode;
  const isDark = resolvedMode === 'dark';

  const defaultItems = React.useMemo<CommandPaletteItem[]>(
    () => [
      {
        id: 'nav-home',
        label: 'Go to Home',
        description: 'Return to the workspace overview',
        keywords: ['home', 'overview', 'start'],
        icon: <HomeOutlinedIcon fontSize="small" />,
        href: '/',
      },
      {
        id: 'toggle-theme',
        label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        description: 'Toggle application color scheme',
        keywords: ['theme', 'dark', 'light', 'mode'],
        icon: <DarkModeOutlinedIcon fontSize="small" />,
        onSelect: () => setMode(isDark ? 'light' : 'dark'),
      },
      {
        id: 'toggle-sidebar',
        label: 'Toggle Sidebar',
        description: 'Collapse or expand the navigation sidebar',
        keywords: ['sidebar', 'navigation', 'menu'],
        icon: <MenuOpenIcon fontSize="small" />,
        onSelect: () => dispatch(toggleSidebarCollapsed()),
      },
    ],
    [dispatch, isDark, setMode],
  );

  const allItems = React.useMemo(() => [...items, ...defaultItems], [items, defaultItems]);

  const filteredItems = React.useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return allItems;
    }
    return allItems.filter((item) => {
      const haystack = [item.label, item.description ?? '', ...(item.keywords ?? [])]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [allItems, query]);

  const handleClose = () => {
    setQuery('');
    dispatch(setCommandPaletteOpen(false));
  };

  const handleActivate = (item: CommandPaletteItem) => {
    handleClose();
    if (item.onSelect) {
      item.onSelect();
      return;
    }
    if (item.href) {
      router.push(item.href);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      aria-label="Command palette"
    >
      <DialogContent sx={{ p: 0 }}>
        <TextField
          autoFocus
          fullWidth
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search workspaces, sprint boards, or actions..."
          variant="standard"
          slotProps={{
            input: {
              disableUnderline: true,
              startAdornment: (
                <InputAdornment position="start" sx={{ pl: 2.5 }}>
                  <SearchOutlinedIcon fontSize="small" color="primary" />
                </InputAdornment>
              ),
              sx: {
                py: 1.75,
                pr: 2.5,
                fontSize: '0.975rem',
                borderBottom: 1,
                borderColor: 'divider',
              },
            },
          }}
        />
        {filteredItems.length === 0 ? (
          <Box sx={{ p: 2 }}>
            <EmptyState
              title="No matching commands"
              description="Try another keyword or clear the search input."
            />
          </Box>
        ) : (
          <List dense sx={{ maxHeight: 380, overflowY: 'auto', p: 1 }}>
            {filteredItems.map((item) => (
              <ListItemButton
                key={item.id}
                onClick={() => handleActivate(item)}
                sx={{ px: 1.75, py: 1, mb: 0.25, borderRadius: '12px' }}
              >
                {item.icon ? (
                  <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
                ) : null}
                <ListItemText
                  primary={
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {item.label}
                    </Typography>
                  }
                  secondary={item.description}
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </DialogContent>
    </Dialog>
  );
}
