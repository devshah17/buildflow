'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import GoogleIcon from '@mui/icons-material/Google';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MuiLink from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import type { ApiSuccessResponse } from '@/lib/api/response';
import { loginSchema } from '@/lib/validation/auth';
import { useAppDispatch } from '@/store';
import { useGetAuthProvidersQuery, type UserProfileDto } from '@/store/api/authApi';
import { baseApi } from '@/store/api/baseApi';
import type { WorkspaceSummaryDto } from '@/store/api/workspaceApi';

type LoginValues = z.infer<typeof loginSchema>;

async function resolvePostLoginDestination(rawCallbackUrl: string | null): Promise<string> {
  if (
    rawCallbackUrl &&
    rawCallbackUrl.startsWith('/') &&
    rawCallbackUrl !== '/' &&
    !rawCallbackUrl.startsWith('/login')
  ) {
    return rawCallbackUrl;
  }

  try {
    const [wsRes, meRes] = await Promise.all([
      fetch('/api/workspaces', { credentials: 'include' }),
      fetch('/api/users/me', { credentials: 'include' }),
    ]);

    if (wsRes.ok) {
      const wsJson = (await wsRes.json()) as ApiSuccessResponse<WorkspaceSummaryDto[]>;
      const workspaces = wsJson.data ?? [];
      if (workspaces.length > 0) {
        if (meRes.ok) {
          const meJson = (await meRes.json()) as ApiSuccessResponse<UserProfileDto>;
          const preferred = workspaces.find((w) => w.id === meJson.data?.lastWorkspaceId);
          if (preferred) {
            return `/${preferred.slug}`;
          }
        }
        return `/${workspaces[0].slug}`;
      }
    }
  } catch {
    // Fall back to home if workspace lookup fails.
  }

  return '/';
}

function LoginForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const rawCallbackUrl = searchParams.get('callbackUrl');
  const authError = searchParams.get('error');
  const { status, update: updateSession } = useSession();
  const { data: providers } = useGetAuthProvidersQuery();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(
    authError ? 'Sign in failed. Please check your credentials and try again.' : null,
  );

  React.useEffect(() => {
    if (status !== 'authenticated') return;
    let active = true;
    void resolvePostLoginDestination(rawCallbackUrl).then((destination) => {
      if (active) {
        router.replace(destination);
      }
    });
    return () => {
      active = false;
    };
  }, [rawCallbackUrl, router, status]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    const res = await signIn('credentials', {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    if (!res || res.error || !res.ok) {
      setServerError('Invalid email or password, or your account is deactivated.');
      return;
    }

    await updateSession();
    dispatch(baseApi.util.resetApiState());
    const destination = await resolvePostLoginDestination(rawCallbackUrl);
    router.replace(destination);
    router.refresh();
  };

  if (status === 'authenticated') {
    return <LoadingSkeleton variant="detail" />;
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 3, sm: 4 },
        borderRadius: '24px',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: '0 20px 56px -16px rgba(0, 0, 0, 0.08)',
      }}
    >
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, letterSpacing: '-0.025em' }}>
            Sign in
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            Enter your credentials to access your organization workspace.
          </Typography>
        </Box>

        {serverError ? <Alert severity="error">{serverError}</Alert> : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack spacing={2}>
            <TextField
              label="Work email"
              type="email"
              fullWidth
              autoComplete="email"
              placeholder="name@company.com"
              {...register('email')}
              error={Boolean(errors.email)}
              helperText={errors.email?.message}
            />
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              fullWidth
              autoComplete="current-password"
              {...register('password')}
              error={Boolean(errors.password)}
              helperText={errors.password?.message}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((prev) => !prev)}
                        edge="end"
                      >
                        {showPassword ? (
                          <VisibilityOffOutlinedIcon fontSize="small" />
                        ) : (
                          <VisibilityOutlinedIcon fontSize="small" />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={isSubmitting}
              sx={{ mt: 0.5 }}
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </Stack>
        </form>

        {providers?.google ? (
          <>
            <Divider>or</Divider>
            <Button
              variant="outlined"
              size="large"
              fullWidth
              startIcon={<GoogleIcon />}
              onClick={() =>
                void signIn('google', {
                  callbackUrl: rawCallbackUrl || '/',
                })
              }
            >
              Continue with Google
            </Button>
          </>
        ) : null}

        <Divider />

        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
          Don&apos;t have a workspace yet?{' '}
          <MuiLink component={Link} href="/register" sx={{ fontWeight: 600 }}>
            Create account
          </MuiLink>
        </Typography>
      </Stack>
    </Paper>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="detail" />}>
      <LoginForm />
    </React.Suspense>
  );
}
