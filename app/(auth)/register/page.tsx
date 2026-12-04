'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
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
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { registerSchema } from '@/lib/validation/auth';
import { useAppDispatch } from '@/store';
import { useRegisterMutation } from '@/store/api/authApi';
import { baseApi } from '@/store/api/baseApi';

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { update: updateSession } = useSession();
  const [registerAccount] = useRegisterMutation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      organizationName: '',
      workspaceName: '',
    },
  });

  const passwordValue = useWatch({ control, name: 'password', defaultValue: '' });

  const passwordChecks = [
    { label: '8+ characters', met: passwordValue.length >= 8 },
    { label: 'Uppercase', met: /[A-Z]/.test(passwordValue) },
    { label: 'Lowercase', met: /[a-z]/.test(passwordValue) },
    { label: 'Number', met: /[0-9]/.test(passwordValue) },
  ];

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      const payload: RegisterValues = {
        name: values.name,
        email: values.email,
        password: values.password,
        ...(values.organizationName?.trim()
          ? { organizationName: values.organizationName.trim() }
          : {}),
        ...(values.workspaceName?.trim() ? { workspaceName: values.workspaceName.trim() } : {}),
      };

      const created = await registerAccount(payload).unwrap();
      const signInRes = await signIn('credentials', {
        email: values.email,
        password: values.password,
        redirect: false,
      });

      if (!signInRes || signInRes.error || !signInRes.ok) {
        router.push('/login');
        return;
      }

      await updateSession();
      dispatch(baseApi.util.resetApiState());
      router.replace(`/${created.workspace.slug}`);
      router.refresh();
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Registration failed'));
    }
  };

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
      <Stack spacing={2.75}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, letterSpacing: '-0.025em' }}>
            Create account
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            Provision your organization and launch your first workspace immediately.
          </Typography>
        </Box>

        {serverError ? <Alert severity="error">{serverError}</Alert> : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack spacing={2}>
            <TextField
              label="Full name"
              fullWidth
              autoComplete="name"
              placeholder="Alex Morgan"
              {...register('name')}
              error={Boolean(errors.name)}
              helperText={errors.name?.message}
            />
            <TextField
              label="Work email"
              type="email"
              fullWidth
              autoComplete="email"
              placeholder="alex@company.com"
              {...register('email')}
              error={Boolean(errors.email)}
              helperText={errors.email?.message}
            />
            <Box>
              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                fullWidth
                autoComplete="new-password"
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
              <Stack
                direction="row"
                spacing={1.5}
                useFlexGap
                sx={{ flexWrap: 'wrap', mt: 1 }}
              >
                {passwordChecks.map((rule) => (
                  <Stack
                    key={rule.label}
                    direction="row"
                    spacing={0.5}
                    sx={{
                      alignItems: 'center',
                      color: rule.met ? 'success.main' : 'text.secondary',
                    }}
                  >
                    {rule.met ? (
                      <CheckCircleOutlinedIcon sx={{ fontSize: 14 }} />
                    ) : (
                      <RadioButtonUncheckedIcon sx={{ fontSize: 14 }} />
                    )}
                    <Typography variant="caption">{rule.label}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>

            <Paper
              variant="outlined"
              sx={{ p: 2, borderRadius: '16px', bgcolor: 'background.default', borderColor: 'divider' }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', fontWeight: 700, letterSpacing: '0.05em', mb: 1.5 }}
              >
                INITIAL TENANT SETUP (OPTIONAL)
              </Typography>
              <Stack spacing={1.5}>
                <TextField
                  label="Organization name"
                  fullWidth
                  placeholder="Acme Corp"
                  {...register('organizationName')}
                  error={Boolean(errors.organizationName)}
                  helperText={errors.organizationName?.message}
                />
                <TextField
                  label="Workspace name"
                  fullWidth
                  placeholder="Core Engineering"
                  {...register('workspaceName')}
                  error={Boolean(errors.workspaceName)}
                  helperText={errors.workspaceName?.message}
                />
              </Stack>
            </Paper>

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Provisioning workspace...' : 'Create workspace'}
            </Button>
          </Stack>
        </form>

        <Divider />

        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <MuiLink component={Link} href="/login" sx={{ fontWeight: 600 }}>
            Sign in
          </MuiLink>
        </Typography>
      </Stack>
    </Paper>
  );
}
