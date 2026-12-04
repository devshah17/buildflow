'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { UserProfileMenu } from '@/components/layout/UserProfileMenu';
import { PriorityBadge } from '@/components/ui/PriorityBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { APP_NAME } from '@/lib/config/constants';
import { useGetHealthQuery, useGetWorkspacesQuery } from '@/store/api';

const PREVIEW_COLUMNS = [
  {
    name: 'To Do',
    accent: '#8E8E93',
    items: [{ key: 'BF-102', title: 'Finalize design system tokens', priority: 'medium' as const }],
  },
  {
    name: 'In Progress',
    accent: '#0071E3',
    items: [
      { key: 'BF-108', title: 'Real-time analytics velocity stream', priority: 'critical' as const },
      { key: 'BF-114', title: 'Mobile touch drag-and-drop gestures', priority: 'high' as const },
    ],
  },
  {
    name: 'Done',
    accent: '#30D158',
    items: [{ key: 'BF-097', title: 'Multi-tenant RBAC policy matrix', priority: 'high' as const }],
  },
];

const FEATURE_TILES = [
  {
    icon: <InsightsOutlinedIcon />,
    eyebrow: 'Analytics',
    title: 'Executive clarity in real time.',
    description:
      'Live Recharts dashboards for velocity, team workload, deadlines, and customizable widget layouts.',
  },
  {
    icon: <AccountTreeOutlinedIcon />,
    eyebrow: 'Backlog & Sprints',
    title: 'Plan sprints at full speed.',
    description:
      'Drag issues seamlessly between backlog and active sprints with automatic carry-over handling.',
  },
  {
    icon: <FactCheckOutlinedIcon />,
    eyebrow: 'Governance',
    title: 'Immutable audit trail.',
    description:
      'Append-only event history recording every workspace, role, permission, and workflow transition.',
  },
];

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Instant Workspace',
    detail: 'Register to auto-provision a tenant-isolated workspace ready for your team.',
  },
  {
    step: '02',
    title: 'Custom Stages & RBAC',
    detail: 'Configure dynamic workflow columns, custom roles, and project-level overrides.',
  },
  {
    step: '03',
    title: 'Ship Every Sprint',
    detail: 'Jump directly from login into interactive Sprint Boards on mobile, tablet, or desktop.',
  },
];

export default function Home() {
  const { status } = useSession();
  const { data: workspaces = [] } = useGetWorkspacesQuery(undefined, {
    skip: status !== 'authenticated',
  });
  const { data: health } = useGetHealthQuery();

  const primaryWorkspace = workspaces[0];
  const isAuthenticated = status === 'authenticated';
  const apiHealthy = health?.status === 'healthy';

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Apple-style Translucent Global Navigation */}
      <AppBar
        position="sticky"
        color="inherit"
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Container maxWidth="lg">
          <Toolbar
            disableGutters
            sx={{ minHeight: { xs: 56, md: 60 }, justifyContent: 'space-between', gap: 2 }}
          >
            <Stack direction="row" spacing={4} sx={{ alignItems: 'center' }}>
              <Link href="/" className="no-underline text-inherit">
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                  <Box
                    sx={{
                      width: 30,
                      height: 30,
                      borderRadius: '8px',
                      bgcolor: 'text.primary',
                      color: 'background.paper',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <LayersOutlinedIcon sx={{ fontSize: 18 }} />
                  </Box>
                  <Typography
                    variant="subtitle1"
                    sx={{ fontWeight: 700, letterSpacing: '-0.025em' }}
                  >
                    {APP_NAME}
                  </Typography>
                </Stack>
              </Link>

              <Stack
                direction="row"
                spacing={3.5}
                sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center' }}
              >
                {[
                  { label: 'Overview', href: '#overview' },
                  { label: 'Sprint Boards', href: '#boards' },
                  { label: 'Capabilities', href: '#capabilities' },
                  { label: 'Workflow', href: '#workflow' },
                ].map((nav) => (
                  <Typography
                    key={nav.label}
                    component="a"
                    href={nav.href}
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      textDecoration: 'none',
                      fontWeight: 500,
                      fontSize: '0.82rem',
                      transition: 'color 150ms ease',
                      '&:hover': { color: 'text.primary' },
                    }}
                  >
                    {nav.label}
                  </Typography>
                ))}
              </Stack>
            </Stack>

            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <ThemeToggle />
              {isAuthenticated ? (
                <>
                  {primaryWorkspace ? (
                    <Button
                      component={Link}
                      href={`/${primaryWorkspace.slug}`}
                      variant="contained"
                      size="small"
                      endIcon={<ArrowForwardIcon fontSize="small" />}
                      sx={{
                        maxWidth: { xs: 170, sm: 'none' },
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Open {primaryWorkspace.name}
                    </Button>
                  ) : null}
                  <UserProfileMenu />
                </>
              ) : (
                <>
                  <Button component={Link} href="/login" variant="outlined" size="small">
                    Sign in
                  </Button>
                  <Button component={Link} href="/register" variant="contained" size="small">
                    Get started
                  </Button>
                </>
              )}
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      <Box component="main" sx={{ flex: 1 }}>
        {/* Centered Apple / Samsung Flagship Product Hero */}
        <Box
          id="overview"
          sx={{
            bgcolor: 'background.paper',
            pt: { xs: 7, sm: 9, md: 11 },
            pb: { xs: 7, md: 10 },
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Container maxWidth="lg">
            <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center', maxWidth: 820, mx: 'auto' }}>
              <Chip
                size="small"
                variant="outlined"
                color="primary"
                icon={<BoltOutlinedIcon sx={{ fontSize: 16 }} />}
                label="Built for Modern Engineering Teams"
                sx={{ px: 0.75 }}
              />

              <Typography
                variant="h1"
                sx={{
                  fontSize: { xs: '2.35rem', sm: '3.25rem', md: '4rem' },
                  lineHeight: 1.06,
                  fontWeight: 700,
                  letterSpacing: '-0.035em',
                }}
              >
                Project delivery.
                <Box
                  component="span"
                  sx={{
                    display: 'block',
                    background: 'linear-gradient(90deg, #0071E3 0%, #5AC8FA 50%, #7C3AED 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  Designed with clarity.
                </Box>
              </Typography>

              <Typography
                variant="body1"
                color="text.secondary"
                sx={{
                  fontSize: { xs: '1.02rem', sm: '1.18rem' },
                  lineHeight: 1.55,
                  maxWidth: 620,
                  fontWeight: 400,
                }}
              >
                Fluid Kanban and Scrum boards, dynamic workflow stages, enterprise RBAC, and live
                analytics — crafted to feel effortless across mobile, iPad, and desktop.
              </Typography>

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{ pt: 1, width: { xs: '100%', sm: 'auto' } }}
              >
                {isAuthenticated && primaryWorkspace ? (
                  <>
                    <Button
                      component={Link}
                      href={`/${primaryWorkspace.slug}`}
                      variant="contained"
                      size="large"
                      endIcon={<ArrowForwardIcon />}
                    >
                      Go to Dashboard
                    </Button>
                    <Button
                      component={Link}
                      href={`/${primaryWorkspace.slug}/projects`}
                      variant="outlined"
                      color="primary"
                      size="large"
                    >
                      Open Sprint Boards
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      component={Link}
                      href="/register"
                      variant="contained"
                      size="large"
                      endIcon={<ArrowForwardIcon />}
                    >
                      Create Workspace
                    </Button>
                    <Button
                      component={Link}
                      href="/login"
                      variant="outlined"
                      color="primary"
                      size="large"
                    >
                      Sign in
                    </Button>
                  </>
                )}
              </Stack>
            </Stack>

            {/* Sleek Studio Preview Stage */}
            <Paper
              variant="outlined"
              sx={{
                mt: { xs: 5, md: 7 },
                borderRadius: '24px',
                overflow: 'hidden',
                bgcolor: 'background.default',
                borderColor: 'divider',
                boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.12)',
              }}
            >
              <Box
                sx={{
                  px: { xs: 2, sm: 3 },
                  py: 1.75,
                  bgcolor: 'background.paper',
                  borderBottom: 1,
                  borderColor: 'divider',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                  flexWrap: 'wrap',
                }}
              >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                  <Stack direction="row" spacing={0.75}>
                    {['#FF5F57', '#FEBC2E', '#28C840'].map((dot) => (
                      <Box
                        key={dot}
                        sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: dot }}
                      />
                    ))}
                  </Stack>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                    {APP_NAME} · Q4 Core Release Board
                  </Typography>
                </Stack>

                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <StatusBadge label="Sprint 14 Active" category="in_progress" />
                  <Chip
                    size="small"
                    variant="outlined"
                    color={apiHealthy ? 'success' : 'default'}
                    label={
                      health ? (apiHealthy ? 'API Connected' : 'API Degraded') : 'Checking API'
                    }
                  />
                </Stack>
              </Box>

              <Box sx={{ p: { xs: 2, sm: 3.5 } }}>
                <Grid container spacing={2}>
                  {PREVIEW_COLUMNS.map((col) => (
                    <Grid key={col.name} size={{ xs: 12, md: 4 }}>
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 2,
                          height: '100%',
                          borderRadius: '18px',
                          bgcolor: 'background.paper',
                        }}
                      >
                        <Stack
                          direction="row"
                          sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}
                        >
                          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                            <Box
                              sx={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                bgcolor: col.accent,
                              }}
                            />
                            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                              {col.name}
                            </Typography>
                          </Stack>
                          <Chip size="small" label={col.items.length} />
                        </Stack>

                        <Stack spacing={1.25}>
                          {col.items.map((item) => (
                            <Paper
                              key={item.key}
                              variant="outlined"
                              sx={{
                                p: 1.75,
                                borderRadius: '14px',
                                bgcolor: 'background.default',
                              }}
                            >
                              <Stack spacing={1}>
                                <Stack
                                  direction="row"
                                  sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                                >
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      fontFamily: 'var(--font-geist-mono)',
                                      fontWeight: 700,
                                      color: 'primary.main',
                                    }}
                                  >
                                    {item.key}
                                  </Typography>
                                  <PriorityBadge priority={item.priority} />
                                </Stack>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                  {item.title}
                                </Typography>
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>

                <Box sx={{ mt: 2.5 }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.75 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                      Sprint Velocity Progress
                    </Typography>
                    <Typography variant="caption" color="primary" sx={{ fontWeight: 700 }}>
                      78% Complete
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={78}
                    sx={{ height: 7, borderRadius: 980 }}
                  />
                </Box>
              </Box>
            </Paper>
          </Container>
        </Box>

        {/* Samsung & Apple Split Showcase Bento Section */}
        <Box id="boards" sx={{ py: { xs: 5, md: 7 } }}>
          <Container maxWidth="lg">
            <Grid container spacing={2.5}>
              {/* Pro Titanium Dark Showcase Tile */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Paper
                  sx={{
                    p: { xs: 3.5, sm: 5 },
                    height: '100%',
                    borderRadius: '26px',
                    bgcolor: '#000000',
                    color: '#F5F5F7',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 4,
                    backgroundImage:
                      'radial-gradient(circle at 85% 15%, rgba(0, 113, 227, 0.28) 0%, transparent 55%)',
                  }}
                >
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: '#2997FF' }}>
                      <ViewKanbanOutlinedIcon fontSize="small" />
                      <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: '0.04em' }}>
                        SPRINT BOARDS PRO
                      </Typography>
                    </Stack>
                    <Typography
                      variant="h3"
                      sx={{ fontWeight: 700, letterSpacing: '-0.025em', color: '#FFFFFF' }}
                    >
                      Drag, drop, and ship without friction.
                    </Typography>
                    <Typography variant="body1" sx={{ color: '#A1A1A6', lineHeight: 1.6 }}>
                      Reorder issues, customize workflow columns dynamically, enforce WIP limits, and
                      switch sprint lanes smoothly on iPhone, iPad, or laptop.
                    </Typography>
                  </Stack>

                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {['Dynamic Stages', 'Optimistic Updates', 'Touch + Mouse DnD', 'WIP Limits'].map(
                      (tag) => (
                        <Chip
                          key={tag}
                          label={tag}
                          size="small"
                          sx={{
                            bgcolor: 'rgba(255, 255, 255, 0.1)',
                            color: '#F5F5F7',
                            border: '1px solid rgba(255, 255, 255, 0.14)',
                          }}
                        />
                      ),
                    )}
                  </Stack>
                </Paper>
              </Grid>

              {/* Pearl Clean Light Showcase Tile */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Paper
                  variant="outlined"
                  sx={{
                    p: { xs: 3.5, sm: 5 },
                    height: '100%',
                    borderRadius: '26px',
                    bgcolor: 'background.paper',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 4,
                  }}
                >
                  <Stack spacing={1.5}>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ alignItems: 'center', color: 'primary.main' }}
                    >
                      <ShieldOutlinedIcon fontSize="small" />
                      <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: '0.04em' }}>
                        ENTERPRISE GOVERNANCE
                      </Typography>
                    </Stack>
                    <Typography variant="h3" sx={{ fontWeight: 700, letterSpacing: '-0.025em' }}>
                      Multi-tenant security built in.
                    </Typography>
                    <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                      7 built-in roles, custom workspace permission matrices, per-project overrides,
                      and complete tenant boundary isolation backed by MongoDB.
                    </Typography>
                  </Stack>

                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {['7 Built-in Roles', 'Custom Matrices', 'Project Overrides', 'Invite Links'].map(
                      (tag) => (
                        <Chip key={tag} label={tag} size="small" variant="outlined" />
                      ),
                    )}
                  </Stack>
                </Paper>
              </Grid>
            </Grid>
          </Container>
        </Box>

        {/* Three Sleek Feature Cards */}
        <Box id="capabilities" sx={{ pb: { xs: 6, md: 8 } }}>
          <Container maxWidth="lg">
            <Grid container spacing={2.5}>
              {FEATURE_TILES.map((tile) => (
                <Grid key={tile.title} size={{ xs: 12, md: 4 }}>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: { xs: 3, sm: 3.5 },
                      height: '100%',
                      borderRadius: '22px',
                      bgcolor: 'background.paper',
                      transition: 'transform 200ms ease, border-color 200ms ease',
                      '&:hover': {
                        transform: 'translateY(-3px)',
                        borderColor: 'primary.main',
                      },
                    }}
                  >
                    <Box
                      sx={{
                        width: 44,
                        height: 44,
                        borderRadius: '14px',
                        bgcolor: 'action.hover',
                        color: 'primary.main',
                        display: 'grid',
                        placeItems: 'center',
                        mb: 2.25,
                      }}
                    >
                      {tile.icon}
                    </Box>
                    <Typography
                      variant="caption"
                      color="primary"
                      sx={{ fontWeight: 700, letterSpacing: '0.03em' }}
                    >
                      {tile.eyebrow}
                    </Typography>
                    <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5, mb: 1 }}>
                      {tile.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                      {tile.description}
                    </Typography>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </Container>
        </Box>

        {/* Sleek Workflow & Final CTA */}
        <Box id="workflow" sx={{ pb: { xs: 8, md: 10 } }}>
          <Container maxWidth="lg">
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 3, sm: 5 },
                borderRadius: '28px',
                bgcolor: 'background.paper',
              }}
            >
              <Grid container spacing={4} sx={{ alignItems: 'center' }}>
                <Grid size={{ xs: 12, lg: 7 }}>
                  <Stack spacing={3}>
                    <Typography variant="h3" sx={{ fontWeight: 700, letterSpacing: '-0.025em' }}>
                      From zero to active sprints in minutes.
                    </Typography>
                    <Grid container spacing={2.5}>
                      {JOURNEY_STEPS.map((item) => (
                        <Grid key={item.step} size={{ xs: 12, sm: 4 }}>
                          <Stack spacing={0.75}>
                            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                              <CheckCircleOutlinedIcon color="primary" sx={{ fontSize: 18 }} />
                              <Typography
                                variant="caption"
                                color="primary"
                                sx={{ fontWeight: 700 }}
                              >
                                Step {item.step}
                              </Typography>
                            </Stack>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                              {item.title}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {item.detail}
                            </Typography>
                          </Stack>
                        </Grid>
                      ))}
                    </Grid>
                  </Stack>
                </Grid>

                <Grid size={{ xs: 12, lg: 5 }}>
                  <Paper
                    sx={{
                      p: { xs: 3, sm: 4 },
                      borderRadius: '22px',
                      bgcolor: 'background.default',
                      border: 1,
                      borderColor: 'divider',
                      textAlign: { xs: 'left', lg: 'center' },
                    }}
                  >
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
                      Ready to begin?
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                      Sign in directly to your dashboard and launch your Sprint Board in one click.
                    </Typography>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={1.25}
                      sx={{ justifyContent: { lg: 'center' } }}
                    >
                      {isAuthenticated && primaryWorkspace ? (
                        <Button
                          component={Link}
                          href={`/${primaryWorkspace.slug}`}
                          variant="contained"
                          size="large"
                          endIcon={<ArrowForwardIcon />}
                        >
                          Open Workspace
                        </Button>
                      ) : (
                        <>
                          <Button component={Link} href="/register" variant="contained" size="large">
                            Start Free
                          </Button>
                          <Button component={Link} href="/login" variant="outlined" size="large">
                            Sign in
                          </Button>
                        </>
                      )}
                    </Stack>
                  </Paper>
                </Grid>
              </Grid>
            </Paper>
          </Container>
        </Box>
      </Box>

      {/* Clean Apple-style Minimal Footer */}
      <Divider />
      <Box component="footer" sx={{ py: 3.5, bgcolor: 'background.default' }}>
        <Container maxWidth="lg">
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
          >
            <Typography variant="caption" color="text.secondary">
              {APP_NAME} · Multi-Tenant Agile Delivery Platform
            </Typography>
            <Stack direction="row" spacing={2.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="caption" color="text.secondary">
                Database: <strong>{health?.database.status ?? 'checking'}</strong>
                {health?.database.latencyMs !== null && health?.database.latencyMs !== undefined
                  ? ` (${health.database.latencyMs} ms)`
                  : ''}
              </Typography>
              <Link href="/login" className="no-underline text-inherit">
                <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>
                  Sign in
                </Typography>
              </Link>
              <Link href="/register" className="no-underline text-inherit">
                <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>
                  Register
                </Typography>
              </Link>
            </Stack>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}
