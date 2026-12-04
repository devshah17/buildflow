'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { WorkspaceDashboard } from '@/components/features/dashboard/WorkspaceDashboard';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

function WorkspaceDashboardContent() {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();

  return (
    <WorkspaceShell workspaceSlug={workspaceSlug}>
      <WorkspaceDashboard workspaceSlug={workspaceSlug} />
    </WorkspaceShell>
  );
}

export default function WorkspaceOverviewPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="card" count={4} />}>
      <WorkspaceDashboardContent />
    </React.Suspense>
  );
}
