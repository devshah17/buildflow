'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import {
  useGetWorkspaceActivityQuery,
  useGetWorkspaceContextQuery,
} from '@/store/api/workspaceApi';

function WorkspaceActivityContent() {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');

  const { data: context } = useGetWorkspaceContextQuery(workspaceSlug);
  const { data, isLoading } = useGetWorkspaceActivityQuery({
    workspaceId: workspaceSlug,
    page,
    limit: 20,
    search: search.trim() || undefined,
  });

  const logs = data?.items ?? [];
  const meta = data?.meta;

  return (
    <WorkspaceShell
      workspaceSlug={workspaceSlug}
      breadcrumbs={[
        { label: context?.workspace.name ?? workspaceSlug, href: `/${workspaceSlug}` },
        { label: 'Activity Log' },
      ]}
    >
      <PageHeader
        title="Workspace Activity & Audit Log"
        subtitle="Immutable record of membership, role, organization, and workspace changes."
      />

      <AppCard
        title="Audit Events"
        action={
          <SearchInput
            value={search}
            onChange={(val) => {
              setPage(1);
              setSearch(val);
            }}
            placeholder="Filter by action or entity..."
            sx={{ width: { xs: '100%', sm: 260 } }}
          />
        }
        noPadding
      >
        {isLoading ? (
          <Stack sx={{ p: 2 }}>
            <LoadingSkeleton variant="table" count={5} />
          </Stack>
        ) : logs.length === 0 ? (
          <Stack sx={{ p: 2 }}>
            <EmptyState
              title="No activity recorded"
              description="Workspace events will appear here as changes occur."
            />
          </Stack>
        ) : (
          <>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Action</TableCell>
                    <TableCell>Actor</TableCell>
                    <TableCell>Entity</TableCell>
                    <TableCell>Timestamp</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id} hover>
                      <TableCell>
                        <Chip label={log.action} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{log.actor?.name ?? 'System'}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {log.actor?.email}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{log.entityType}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {log.entityId}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            {meta && meta.totalPages > 1 ? (
              <Stack
                direction="row"
                spacing={1.5}
                useFlexGap
                sx={{
                  p: 2,
                  justifyContent: { xs: 'space-between', sm: 'flex-end' },
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <Typography variant="caption" color="text.secondary">
                  Page {meta.page} of {meta.totalPages}
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </Stack>
            ) : null}
          </>
        )}
      </AppCard>
    </WorkspaceShell>
  );
}

export default function WorkspaceActivityPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="table" count={5} />}>
      <WorkspaceActivityContent />
    </React.Suspense>
  );
}
