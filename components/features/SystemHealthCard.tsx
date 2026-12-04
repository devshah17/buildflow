'use client';

import * as React from 'react';
import RefreshIcon from '@mui/icons-material/Refresh';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { AppCard } from '@/components/ui/AppCard';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useGetHealthQuery } from '@/store/api/baseApi';

/**
 * Displays live API and MongoDB connectivity status via RTK Query (/api/health).
 */
export function SystemHealthCard() {
  const { data, isLoading, isError, isFetching, refetch } = useGetHealthQuery();

  if (isLoading) {
    return (
      <AppCard title="Platform Health">
        <LoadingSkeleton variant="detail" />
      </AppCard>
    );
  }

  if (isError || !data) {
    return (
      <AppCard title="Platform Health">
        <ErrorState
          title="Health check unavailable"
          message="Could not reach /api/health. Verify the Next.js server is running."
          onRetry={() => void refetch()}
        />
      </AppCard>
    );
  }

  const isHealthy = data.status === 'healthy';
  const dbCategory = data.database.status === 'connected' ? 'done' : 'todo';

  return (
    <AppCard
      title="Platform Health"
      subtitle={`Service: ${data.service}`}
      action={
        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshIcon fontSize="small" />}
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          {isFetching ? 'Checking...' : 'Refresh'}
        </Button>
      }
    >
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="body2" color="text.secondary">
            API Status
          </Typography>
          <StatusBadge
            label={isHealthy ? 'Healthy' : 'Degraded'}
            category={isHealthy ? 'done' : 'in_progress'}
          />
        </Stack>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="body2" color="text.secondary">
            MongoDB Atlas
          </Typography>
          <StatusBadge
            label={data.database.status}
            category={dbCategory}
          />
        </Stack>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="body2" color="text.secondary">
            DB Latency
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {data.database.latencyMs !== null ? `${data.database.latencyMs} ms` : 'Unavailable'}
          </Typography>
        </Stack>
      </Stack>
    </AppCard>
  );
}
