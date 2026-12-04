'use client';

import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import { BoardView } from '@/components/features/boards/BoardView';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { useGetProjectDetailsQuery } from '@/store/api/projectApi';

function ProjectBoardContent() {
  const { workspaceSlug, projectKey } = useParams<{
    workspaceSlug: string;
    projectKey: string;
  }>();

  const {
    data: project,
    isLoading,
    isError,
    refetch,
  } = useGetProjectDetailsQuery({ workspaceId: workspaceSlug, projectId: projectKey });

  return (
    <WorkspaceShell
      workspaceSlug={workspaceSlug}
      breadcrumbs={[
        { label: workspaceSlug, href: `/${workspaceSlug}` },
        { label: 'Projects', href: `/${workspaceSlug}/projects` },
        { label: project?.key ?? projectKey, href: `/${workspaceSlug}/projects/${projectKey}` },
        { label: 'Board' },
      ]}
    >
      {isLoading ? (
        <LoadingSkeleton variant="detail" />
      ) : isError || !project ? (
        <ErrorState
          title="Project not found"
          message="Could not load board for this project."
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <PageHeader
            title={`${project.key} Board`}
            subtitle={`Drag cards across columns, configure WIP limits, and inspect work items for ${project.name}.`}
          />
          <BoardView
            workspaceSlug={workspaceSlug}
            projectId={project.id}
            projectKey={project.key}
            permissions={project.permissions}
          />
        </>
      )}
    </WorkspaceShell>
  );
}

export default function ProjectBoardPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="detail" />}>
      <ProjectBoardContent />
    </Suspense>
  );
}
