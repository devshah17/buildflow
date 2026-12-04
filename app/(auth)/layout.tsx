import * as React from 'react';
import Link from 'next/link';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { APP_NAME } from '@/lib/config/constants';

const AUTH_PILLARS = [
  'Multi-tenant organizations and workspaces with strict isolation',
  '7 built-in roles, custom RBAC matrices, and project overrides',
  'Fluid Sprint & Kanban boards with real-time delivery analytics',
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '5fr 7fr' },
        bgcolor: 'background.default',
      }}
    >
      {/* Left sleek studio titanium showcase panel */}
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          p: 5,
          bgcolor: '#000000',
          color: '#F5F5F7',
          borderRight: '1px solid rgba(255, 255, 255, 0.1)',
          backgroundImage:
            'radial-gradient(circle at 85% 15%, rgba(0, 113, 227, 0.28) 0%, transparent 55%)',
        }}
      >
        <Link href="/" className="no-underline text-inherit">
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: '9px',
                bgcolor: '#FFFFFF',
                color: '#000000',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <LayersOutlinedIcon sx={{ fontSize: 18 }} />
            </Box>
            <Typography
              variant="h6"
              sx={{ fontWeight: 700, letterSpacing: '-0.025em', color: '#F5F5F7' }}
            >
              {APP_NAME}
            </Typography>
          </Stack>
        </Link>

        <Stack spacing={3} sx={{ maxWidth: 420 }}>
          <Typography
            variant="overline"
            sx={{ color: '#2997FF', fontWeight: 700, letterSpacing: '0.06em' }}
          >
            Designed for Teams
          </Typography>
          <Typography
            variant="h3"
            sx={{ fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.12, color: '#FFFFFF' }}
          >
            Every sprint, issue, and release in perfect focus.
          </Typography>
          <Typography variant="body2" sx={{ color: '#A1A1A6', lineHeight: 1.65 }}>
            Coordinate projects, enforce role-based access controls, and launch sprint boards across
            every device seamlessly.
          </Typography>

          <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.12)' }} />

          <Stack spacing={1.5}>
            {AUTH_PILLARS.map((pillar) => (
              <Stack key={pillar} direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
                <CheckCircleOutlinedIcon sx={{ fontSize: 18, color: '#2997FF', mt: 0.2 }} />
                <Typography variant="body2" sx={{ color: '#D2D2D7' }}>
                  {pillar}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Stack>

        <Paper
          variant="outlined"
          sx={{
            p: 2.25,
            borderRadius: '18px',
            bgcolor: 'rgba(255, 255, 255, 0.06)',
            backdropFilter: 'blur(16px)',
            borderColor: 'rgba(255, 255, 255, 0.12)',
            color: '#A1A1A6',
          }}
        >
          <Typography variant="caption" sx={{ display: 'block', color: '#F5F5F7', fontWeight: 600 }}>
            Instant Workspace Access
          </Typography>
          <Typography variant="caption" sx={{ color: '#A1A1A6' }}>
            New accounts launch with an isolated organization, workspace, and direct board shortcuts.
          </Typography>
        </Paper>
      </Box>

      {/* Right auth form column */}
      <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        <Box
          component="header"
          sx={{
            px: { xs: 2.5, sm: 4 },
            py: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Link href="/" className="no-underline text-inherit">
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
              <ArrowBackIcon fontSize="small" />
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                Back to {APP_NAME}
              </Typography>
            </Stack>
          </Link>
          <ThemeToggle />
        </Box>

        <Container
          maxWidth="sm"
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            py: 4,
          }}
        >
          <Box sx={{ width: '100%', maxWidth: 440 }}>{children}</Box>
        </Container>
      </Box>
    </Box>
  );
}
