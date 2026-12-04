'use client';

import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';
import { IssueDetailView } from '@/components/features/issues/IssueDetailView';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useGetProjectDetailsQuery } from '@/store/api/projectApi';

function IssueDetailPageContent() {
  const { workspaceSlug, projectKey, issueKey } = useParams<{
    workspaceSlug: string;
    projectKey: string;
    issueKey: string;
  }>();
  const router = useRouter();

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
        { label: 'Issues', href: `/${workspaceSlug}/projects/${projectKey}/issues` },
        { label: issueKey.toUpperCase() },
      ]}
    >
      <Stack direction="row" sx={{ mb: 2 }}>
        <Button
          component={Link}
          href={`/${workspaceSlug}/projects/${projectKey}/issues`}
          startIcon={<ArrowBackOutlined />}
          size="small"
        >
          Back to {projectKey} Issues
        </Button>
      </Stack>

      {isLoading ? (
        <LoadingSkeleton variant="detail" />
      ) : isError || !project ? (
        <ErrorState
          title="Project not found"
          message="Could not load project context for this issue."
          onRetry={() => void refetch()}
        />
      ) : (
        <IssueDetailView
          workspaceId={workspaceSlug}
          workspaceSlug={workspaceSlug}
          projectId={project.id}
          projectKey={project.key}
          issueIdOrKey={issueKey}
          permissions={project.permissions}
          onSelectIssueKey={(nextKey) =>
            router.push(`/${workspaceSlug}/projects/${project.key}/issues/${nextKey}`)
          }
          onDeleted={() =>
            router.push(`/${workspaceSlug}/projects/${project.key}/issues`)
          }
          onMoved={(targetProjectKey, newKey) =>
            router.push(`/${workspaceSlug}/projects/${targetProjectKey}/issues/${newKey}`)
          }
        />
      )}
    </WorkspaceShell>
  );
}

export default function IssueDetailPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="detail" />}>
      <IssueDetailPageContent />
    </Suspense>
  );
}
