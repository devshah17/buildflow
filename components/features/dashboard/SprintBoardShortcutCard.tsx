'use client';

import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import PlaylistAddCheckOutlinedIcon from '@mui/icons-material/PlaylistAddCheckOutlined';
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { memo, useMemo } from 'react';
import type { DashboardDto, ProjectSummaryDto } from '@/store/api';

interface SprintBoardShortcutCardProps {
  workspaceSlug: string;
  projects: ProjectSummaryDto[];
  selectedProjectId: string;
  sprintProgress: DashboardDto['charts']['sprintProgress'];
}

/**
 * Prominent post-login dashboard shortcut card for jumping straight into any project's
 * Kanban/Scrum Sprint Board or Backlog across mobile, tablet, and laptop viewports.
 */
export const SprintBoardShortcutCard = memo(function SprintBoardShortcutCard({
  workspaceSlug,
  projects,
  selectedProjectId,
  sprintProgress,
}: SprintBoardShortcutCardProps) {
  const { featuredProject, activeSprint } = useMemo(() => {
    const activeByProjectKey = new Map(
      sprintProgress
        .filter((s) => s.status === 'active')
        .map((s) => [s.projectKey, s]),
    );
    const chosen =
      (selectedProjectId ? projects.find((p) => p.id === selectedProjectId) : undefined) ??
      projects.find((p) => activeByProjectKey.has(p.key)) ??
      projects[0];

    const sprint = chosen
      ? sprintProgress.find((s) => s.projectKey === chosen.key && s.status === 'active') ??
        sprintProgress.find((s) => s.projectKey === chosen.key)
      : sprintProgress.find((s) => s.status === 'active') ?? sprintProgress[0];

    return { featuredProject: chosen, activeSprint: sprint };
  }, [projects, selectedProjectId, sprintProgress]);

  if (projects.length === 0) {
    return (
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, sm: 2.5 },
          mb: 2.5,
          borderRadius: '20px',
          borderColor: 'primary.main',
          bgcolor: 'background.paper',
          boxShadow: '0 8px 28px -8px rgba(0, 113, 227, 0.14)',
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Quick Start: Sprint Boards
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Create your first project to launch interactive Scrum or Kanban sprint boards.
            </Typography>
          </Box>
          <Button
            component={Link}
            href={`/${workspaceSlug}/projects`}
            variant="contained"
            size="small"
            startIcon={<FolderOutlinedIcon />}
            sx={{ width: { xs: '100%', sm: 'auto' }, flexShrink: 0 }}
          >
            Go to Projects
          </Button>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2, sm: 2.5 },
        mb: 2.5,
        borderRadius: '20px',
        borderColor: 'primary.main',
        bgcolor: 'background.paper',
        boxShadow: '0 8px 28px -8px rgba(0, 113, 227, 0.14)',
      }}
    >
      <Stack spacing={1.5}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { md: 'center' } }}
        >
          <Stack spacing={0.5} sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <RocketLaunchOutlinedIcon color="primary" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Sprint Board Shortcut
              </Typography>
              {activeSprint ? (
                <Chip
                  size="small"
                  color={activeSprint.status === 'active' ? 'primary' : 'default'}
                  variant="outlined"
                  label={`${activeSprint.projectKey} · ${activeSprint.name} (${activeSprint.completionPercentage}%)`}
                />
              ) : null}
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Jump directly to {featuredProject?.name ?? 'your project'}&apos;s board or switch
              between project sprint boards in one tap.
            </Typography>
          </Stack>

          {featuredProject ? (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ width: { xs: '100%', md: 'auto' }, flexShrink: 0 }}
            >
              <Button
                component={Link}
                href={`/${workspaceSlug}/projects/${featuredProject.key}/board`}
                variant="contained"
                size="medium"
                startIcon={<ViewKanbanOutlinedIcon />}
                sx={{ width: { xs: '100%', sm: 'auto' } }}
              >
                Open {featuredProject.key} Board
              </Button>
              <Button
                component={Link}
                href={`/${workspaceSlug}/projects/${featuredProject.key}/backlog`}
                variant="outlined"
                size="medium"
                startIcon={<PlaylistAddCheckOutlinedIcon />}
                sx={{ width: { xs: '100%', sm: 'auto' } }}
              >
                Backlog &amp; Sprints
              </Button>
            </Stack>
          ) : null}
        </Stack>

        {projects.length > 1 ? (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              All Sprint Boards:
            </Typography>
            {projects.slice(0, 8).map((proj) => (
              <Chip
                key={proj.id}
                component={Link}
                href={`/${workspaceSlug}/projects/${proj.key}/board`}
                clickable
                size="small"
                color={proj.id === featuredProject?.id ? 'primary' : 'default'}
                variant={proj.id === featuredProject?.id ? 'filled' : 'outlined'}
                icon={<ViewKanbanOutlinedIcon />}
                label={`${proj.key} · ${proj.name}`}
              />
            ))}
          </Stack>
        ) : null}
      </Stack>
    </Paper>
  );
});
