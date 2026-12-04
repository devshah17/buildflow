'use client';

import * as React from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';
import CircleIcon from '@mui/icons-material/Circle';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import Avatar from '@mui/material/Avatar';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { UserAvailability } from '@/models/User';
import { useAppDispatch } from '@/store';
import { useGetCurrentUserQuery, useUpdateProfileMutation } from '@/store/api/authApi';
import { enqueueToast } from '@/store/slices/uiSlice';

const AVAILABILITY_COLORS: Record<UserAvailability, string> = {
  online: '#16A34A',
  busy: '#DC2626',
  away: '#D97706',
  offline: '#64748B',
};

const AVAILABILITY_LABELS: Record<UserAvailability, string> = {
  online: 'Online',
  busy: 'Busy',
  away: 'Away',
  offline: 'Offline',
};

/**
 * Top-bar user menu with live availability status switcher, profile link, and sign-out.
 */
export function UserProfileMenu() {
  const dispatch = useAppDispatch();
  const { data: user } = useGetCurrentUserQuery();
  const [updateProfile] = useUpdateProfileMutation();
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);

  if (!user) {
    return null;
  }

  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAvailabilityChange = async (availability: UserAvailability) => {
    setAnchorEl(null);
    try {
      await updateProfile({ availability }).unwrap();
      dispatch(
        enqueueToast({
          message: `Status updated to ${AVAILABILITY_LABELS[availability]}`,
          severity: 'success',
        }),
      );
    } catch {
      dispatch(enqueueToast({ message: 'Failed to update availability', severity: 'error' }));
    }
  };

  return (
    <>
      <Tooltip title={`${user.name} (${AVAILABILITY_LABELS[user.availability]})`}>
        <IconButton
          size="small"
          onClick={(e) => setAnchorEl(e.currentTarget)}
          aria-label="User profile menu"
        >
          <Badge
            overlap="circular"
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            variant="dot"
            sx={{
              '& .MuiBadge-badge': {
                bgcolor: AVAILABILITY_COLORS[user.availability],
                boxShadow: (theme) => `0 0 0 2px ${theme.palette.background.paper}`,
              },
            }}
          >
            <Avatar src={user.avatarUrl} sx={{ width: 32, height: 32, fontSize: '0.8rem' }}>
              {initials}
            </Avatar>
          </Badge>
        </IconButton>
      </Tooltip>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        slotProps={{ paper: { sx: { width: 240 } } }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography variant="subtitle2" noWrap>
            {user.name}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            {user.email}
          </Typography>
        </Box>
        <Divider />
        {(['online', 'busy', 'away', 'offline'] as const).map((status) => (
          <MenuItem
            key={status}
            selected={user.availability === status}
            onClick={() => void handleAvailabilityChange(status)}
          >
            <ListItemIcon>
              <CircleIcon sx={{ fontSize: 12, color: AVAILABILITY_COLORS[status] }} />
            </ListItemIcon>
            <ListItemText primary={AVAILABILITY_LABELS[status]} />
          </MenuItem>
        ))}
        <Divider />
        <MenuItem component={Link} href="/settings/profile" onClick={() => setAnchorEl(null)}>
          <ListItemIcon>
            <PersonOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Profile & Account" />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            void signOut({ callbackUrl: '/login' });
          }}
        >
          <ListItemIcon>
            <LogoutOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Sign out" />
        </MenuItem>
      </Menu>
    </>
  );
}
