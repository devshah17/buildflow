import * as React from 'react';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';

export interface LoadingSkeletonProps {
  variant?: 'card' | 'table' | 'board' | 'detail';
  count?: number;
}

/**
 * Reusable loading placeholder matching cards, tables, Kanban boards, and detail views.
 */
export function LoadingSkeleton({ variant = 'card', count = 3 }: LoadingSkeletonProps) {
  if (variant === 'table') {
    return (
      <Stack spacing={1.25} aria-label="Loading table">
        <Skeleton variant="rounded" height={40} />
        {Array.from({ length: count }).map((_, index) => (
          <Skeleton key={index} variant="rounded" height={48} />
        ))}
      </Stack>
    );
  }

  if (variant === 'board') {
    return (
      <Grid container spacing={2} aria-label="Loading board">
        {Array.from({ length: count }).map((_, columnIndex) => (
          <Grid key={columnIndex} size={{ xs: 12, md: 4 }}>
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
              }}
            >
              <Skeleton variant="text" width="45%" height={28} sx={{ mb: 1.5 }} />
              <Stack spacing={1.5}>
                <Skeleton variant="rounded" height={92} />
                <Skeleton variant="rounded" height={92} />
              </Stack>
            </Box>
          </Grid>
        ))}
      </Grid>
    );
  }

  if (variant === 'detail') {
    return (
      <Stack spacing={2} aria-label="Loading details">
        <Skeleton variant="text" width="60%" height={36} />
        <Skeleton variant="text" width="35%" height={22} />
        <Skeleton variant="rounded" height={180} />
      </Stack>
    );
  }

  return (
    <Grid container spacing={2} aria-label="Loading content">
      {Array.from({ length: count }).map((_, index) => (
        <Grid key={index} size={{ xs: 12, sm: 6, md: 4 }}>
          <Skeleton variant="rounded" height={140} />
        </Grid>
      ))}
    </Grid>
  );
}
