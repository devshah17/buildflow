'use client';

import CloseOutlined from '@mui/icons-material/CloseOutlined';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { IssueDetailView } from '@/components/features/issues/IssueDetailView';
import type { Permission } from '@/lib/config/permissions';

interface IssueDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  workspaceSlug: string;
  projectId: string;
  projectKey: string;
  issueIdOrKey: string | null;
  permissions: Permission[];
  onSelectIssueKey: (issueKey: string) => void;
  onMoved?: (targetProjectKey: string, newIssueKey: string) => void;
}

export function IssueDetailDrawer({
  open,
  onClose,
  workspaceId,
  workspaceSlug,
  projectId,
  projectKey,
  issueIdOrKey,
  permissions,
  onSelectIssueKey,
  onMoved,
}: IssueDetailDrawerProps) {
  return (
    <Drawer
      anchor="right"
      open={open && Boolean(issueIdOrKey)}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100vw', sm: '92vw', md: 780, lg: 920 },
            p: { xs: 2, sm: 3 },
            overflowY: 'auto',
          },
        },
      }}
    >
      <Stack
        direction="row"
        sx={{ mb: 2, justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Typography variant="subtitle2" color="text.secondary">
          {projectKey} · Issue Inspector
        </Typography>
        <IconButton onClick={onClose} aria-label="Close issue drawer">
          <CloseOutlined />
        </IconButton>
      </Stack>

      {issueIdOrKey && (
        <Box>
          <IssueDetailView
            workspaceId={workspaceId}
            workspaceSlug={workspaceSlug}
            projectId={projectId}
            projectKey={projectKey}
            issueIdOrKey={issueIdOrKey}
            permissions={permissions}
            inDrawer
            onSelectIssueKey={onSelectIssueKey}
            onDeleted={onClose}
            onMoved={onMoved}
          />
        </Box>
      )}
    </Drawer>
  );
}
