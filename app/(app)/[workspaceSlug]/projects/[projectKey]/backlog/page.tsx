'use client';

import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import { BacklogSprintView } from '@/components/features/boards/BacklogSprintView';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { useGetProjectDetailsQuery } from '@/store/api/projectApi';

function ProjectBacklogContent() {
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
        { label: 'Backlog & Sprints' },
      ]}
    >
      {isLoading ? (
        <LoadingSkeleton variant="table" />
      ) : isError || !project ? (
        <ErrorState
          title="Project not found"
          message="Could not load backlog and sprints."
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <PageHeader
            title={`${project.key} Backlog & Sprints`}
            subtitle={`Plan sprints, rank backlog items, filter by epic, and track capacity for ${project.name}.`}
          />
          <BacklogSprintView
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

export default function ProjectBacklogPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="table" />}>
      <ProjectBacklogContent />
    </Suspense>
  );
}
