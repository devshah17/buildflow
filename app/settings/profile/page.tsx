'use client';

import * as React from 'react';
import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AppShell, type AppNavItem } from '@/components/layout/AppShell';
import { UserProfileMenu } from '@/components/layout/UserProfileMenu';
import { AppCard } from '@/components/ui/AppCard';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { changePasswordSchema, updateProfileSchema } from '@/lib/validation/auth';
import { useAppDispatch, useAppSelector } from '@/store';
import {
  useChangePasswordMutation,
  useDeactivateAccountMutation,
  useDeleteAccountMutation,
  useGetCurrentUserQuery,
  useUpdateProfileMutation,
} from '@/store/api/authApi';
import { enqueueToast } from '@/store/slices/uiSlice';

type ProfileFormValues = z.infer<typeof updateProfileSchema>;
type PasswordFormValues = z.infer<typeof changePasswordSchema>;

export default function ProfileSettingsPage() {
  const { status } = useSession();
  const dispatch = useAppDispatch();
  const activeSlug = useAppSelector((s) => s.ui.activeWorkspaceSlug);
  const { data: user, isLoading, isError, refetch } = useGetCurrentUserQuery(undefined, {
    skip: status !== 'authenticated',
  });
  const [updateProfile] = useUpdateProfileMutation();
  const [changePassword] = useChangePasswordMutation();
  const [deactivateAccount, { isLoading: deactivating }] = useDeactivateAccountMutation();
  const [deleteAccount, { isLoading: deleting }] = useDeleteAccountMutation();

  const [deactivateOpen, setDeactivateOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [confirmPassword, setConfirmPassword] = React.useState('');

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    values: user
      ? {
          name: user.name,
          avatarUrl: user.avatarUrl ?? '',
          jobTitle: user.jobTitle ?? '',
          timezone: user.timezone,
          availability: user.availability,
          availabilityMessage: user.availabilityMessage ?? '',
        }
      : undefined,
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const navItems: AppNavItem[] = [
    {
      id: 'home',
      label: activeSlug ? 'Back to Workspace' : 'Overview',
      href: activeSlug ? `/${activeSlug}` : '/',
      icon: <HomeOutlinedIcon fontSize="small" />,
    },
    {
      id: 'profile',
      label: 'Profile & Account',
      href: '/settings/profile',
      icon: <PersonOutlinedIcon fontSize="small" />,
    },
  ];

  const onSaveProfile = async (values: ProfileFormValues) => {
    try {
      await updateProfile(values).unwrap();
      dispatch(enqueueToast({ message: 'Profile updated', severity: 'success' }));
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to update profile'),
          severity: 'error',
        }),
      );
    }
  };

  const onChangePassword = async (values: PasswordFormValues) => {
    try {
      await changePassword(values).unwrap();
      passwordForm.reset();
      dispatch(
        enqueueToast({
          message: 'Password updated. Please sign in again if prompted.',
          severity: 'success',
        }),
      );
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Failed to change password'),
          severity: 'error',
        }),
      );
    }
  };

  const handleDeactivate = async () => {
    try {
      await deactivateAccount({
        password: confirmPassword || undefined,
        confirmation: 'DEACTIVATE',
      }).unwrap();
      setDeactivateOpen(false);
      await signOut({ callbackUrl: '/login' });
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to deactivate account'),
          severity: 'error',
        }),
      );
    }
  };

  const handleDelete = async () => {
    try {
      await deleteAccount({
        password: confirmPassword || undefined,
        confirmation: 'DELETE',
      }).unwrap();
      setDeleteOpen(false);
      await signOut({ callbackUrl: '/login' });
    } catch (err) {
      dispatch(
        enqueueToast({
          message: getApiErrorMessage(err, 'Unable to delete account'),
          severity: 'error',
        }),
      );
    }
  };

  if (status === 'unauthenticated') {
    return (
      <AppShell navItems={[]}>
        <Stack spacing={2} sx={{ maxWidth: 440, mx: 'auto', mt: 6 }}>
          <ErrorState title="Sign in required" message="Sign in to manage your account." />
          <Button component={Link} href="/login?callbackUrl=/settings/profile" variant="contained">
            Sign in
          </Button>
        </Stack>
      </AppShell>
    );
  }

  return (
    <AppShell
      navItems={navItems}
      breadcrumbs={[{ label: 'Settings' }, { label: 'Profile & Account' }]}
      topBarActions={<UserProfileMenu />}
    >
      <PageHeader
        title="Profile & Account Settings"
        subtitle="Manage your personal details, availability status, password, and account lifecycle."
      />

      {isLoading || !user ? (
        <LoadingSkeleton variant="card" count={2} />
      ) : isError ? (
        <ErrorState message="Could not load your profile." onRetry={() => void refetch()} />
      ) : (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 7 }}>
            <AppCard title="Profile Details">
              <form onSubmit={profileForm.handleSubmit(onSaveProfile)} noValidate>
                <Stack spacing={2}>
                  <TextField label="Email" value={user.email} disabled fullWidth />
                  <TextField
                    label="Full name"
                    fullWidth
                    {...profileForm.register('name')}
                    error={Boolean(profileForm.formState.errors.name)}
                    helperText={profileForm.formState.errors.name?.message}
                  />
                  <TextField
                    label="Job title"
                    fullWidth
                    {...profileForm.register('jobTitle')}
                  />
                  <TextField
                    label="Avatar URL"
                    fullWidth
                    {...profileForm.register('avatarUrl')}
                    error={Boolean(profileForm.formState.errors.avatarUrl)}
                    helperText={profileForm.formState.errors.avatarUrl?.message}
                  />
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <Controller
                      name="availability"
                      control={profileForm.control}
                      render={({ field }) => (
                        <TextField
                          select
                          label="Availability"
                          fullWidth
                          value={field.value ?? 'online'}
                          onChange={field.onChange}
                        >
                          <MenuItem value="online">Online</MenuItem>
                          <MenuItem value="busy">Busy</MenuItem>
                          <MenuItem value="away">Away</MenuItem>
                          <MenuItem value="offline">Offline</MenuItem>
                        </TextField>
                      )}
                    />
                    <TextField
                      label="Timezone"
                      fullWidth
                      {...profileForm.register('timezone')}
                    />
                  </Stack>
                  <TextField
                    label="Status message"
                    fullWidth
                    placeholder="In deep focus until 4 PM"
                    {...profileForm.register('availabilityMessage')}
                  />
                  <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                    <Button
                      type="submit"
                      variant="contained"
                      disabled={profileForm.formState.isSubmitting}
                    >
                      {profileForm.formState.isSubmitting ? 'Saving...' : 'Save profile'}
                    </Button>
                  </Stack>
                </Stack>
              </form>
            </AppCard>
          </Grid>

          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={2.5}>
              <AppCard title="Security" subtitle="Update your password">
                <form onSubmit={passwordForm.handleSubmit(onChangePassword)} noValidate>
                  <Stack spacing={2}>
                    <TextField
                      label="Current password"
                      type="password"
                      fullWidth
                      {...passwordForm.register('currentPassword')}
                      error={Boolean(passwordForm.formState.errors.currentPassword)}
                      helperText={passwordForm.formState.errors.currentPassword?.message}
                    />
                    <TextField
                      label="New password"
                      type="password"
                      fullWidth
                      {...passwordForm.register('newPassword')}
                      error={Boolean(passwordForm.formState.errors.newPassword)}
                      helperText={passwordForm.formState.errors.newPassword?.message}
                    />
                    <Button
                      type="submit"
                      variant="outlined"
                      disabled={passwordForm.formState.isSubmitting}
                    >
                      {passwordForm.formState.isSubmitting ? 'Updating...' : 'Change password'}
                    </Button>
                  </Stack>
                </form>
              </AppCard>

              <AppCard title="Account Lifecycle" subtitle="Deactivate or permanently delete">
                <Stack spacing={2}>
                  <Alert severity="warning">
                    Deactivating suspends your login immediately. Deletion removes personal data
                    and revokes active sessions.
                  </Alert>
                  {user.hasPassword ? (
                    <TextField
                      label="Confirm current password for lifecycle actions"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      fullWidth
                    />
                  ) : null}
                  <Typography variant="caption" color="text.secondary">
                    Last active: {user.lastActiveAt ?? 'Just now'}
                  </Typography>
                  <Stack direction="row" spacing={1.5}>
                    <Button
                      variant="outlined"
                      color="warning"
                      onClick={() => setDeactivateOpen(true)}
                    >
                      Deactivate
                    </Button>
                    <Button
                      variant="outlined"
                      color="error"
                      onClick={() => setDeleteOpen(true)}
                    >
                      Delete account
                    </Button>
                  </Stack>
                </Stack>
              </AppCard>
            </Stack>
          </Grid>
        </Grid>
      )}

      <ConfirmDialog
        open={deactivateOpen}
        title="Deactivate your account?"
        description="Your sessions will be terminated and you will not be able to sign in until reactivated."
        confirmText="Deactivate"
        destructive
        loading={deactivating}
        onCancel={() => setDeactivateOpen(false)}
        onConfirm={() => void handleDeactivate()}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Permanently delete your account?"
        description="This removes your personal profile and memberships. Organizations with other members must transfer ownership first."
        confirmText="Delete account"
        destructive
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </AppShell>
  );
}
