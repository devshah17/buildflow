'use client';

import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { formatDistanceToNow } from 'date-fns';
import { useState } from 'react';
import { IssueTypeBadge } from '@/components/ui/IssueTypeBadge';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useToast } from '@/lib/hooks/useToast';
import { ISSUE_LINK_TYPES, type IssueLinkType } from '@/lib/config/constants';
import {
  useCreateIssueLinkMutation,
  useDeleteIssueLinkMutation,
  useListIssueActivityQuery,
  useListIssueLinksQuery,
} from '@/store/api';

export function IssueActivityTab({
  workspaceId,
  projectId,
  issueId,
}: {
  workspaceId: string;
  projectId: string;
  issueId: string;
}) {
  const { data, isLoading } = useListIssueActivityQuery({ workspaceId, projectId, issueId });
  const items = data?.items ?? [];

  if (isLoading) {
    return (
      <Typography variant="body2" color="text.secondary">
        Loading activity history...
      </Typography>
    );
  }

  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No activity recorded yet.
      </Typography>
    );
  }

  return (
    <Stack spacing={1.25}>
      {items.map((item) => (
        <Paper key={item.id} variant="outlined" sx={{ p: 1.5, borderRadius: '16px' }}>
          <Stack
            direction="row"
            spacing={1.25}
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
              <Avatar sx={{ width: 26, height: 26, fontSize: '0.75rem' }}>
                {item.actor?.name?.charAt(0).toUpperCase() ?? '?'}
              </Avatar>
              <Box>
                <Typography variant="body2">
                  <strong>{item.actor?.name ?? 'User'}</strong>{' '}
                  {item.action.replace('.', ' ')}
                  {item.field ? ` (${item.field})` : ''}
                </Typography>
                {(item.fromValue !== null || item.toValue !== null) && (
                  <Typography variant="caption" color="text.secondary">
                    {item.fromValue !== null ? `From: ${String(item.fromValue)} ` : ''}
                    {item.toValue !== null ? `→ ${String(item.toValue)}` : ''}
                  </Typography>
                )}
              </Box>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
            </Typography>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

export function IssueLinksTab({
  workspaceId,
  projectId,
  issueId,
  canEdit,
  onSelectIssueKey,
}: {
  workspaceId: string;
  projectId: string;
  issueId: string;
  canEdit: boolean;
  onSelectIssueKey?: (issueKey: string) => void;
}) {
  const toast = useToast();
  const { data: links = [], isLoading } = useListIssueLinksQuery({
    workspaceId,
    projectId,
    issueId,
  });
  const [createLink, { isLoading: isCreating }] = useCreateIssueLinkMutation();
  const [deleteLink] = useDeleteIssueLinkMutation();

  const [linkType, setLinkType] = useState<IssueLinkType>('blocks');
  const [targetKey, setTargetKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!targetKey.trim()) {
      setErrorMsg('Enter an issue key such as PROJ-12');
      return;
    }
    try {
      await createLink({
        workspaceId,
        projectId,
        issueId,
        linkType,
        targetIssueIdOrKey: targetKey.trim(),
      }).unwrap();
      setTargetKey('');
      toast.success('Issue linked');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to create issue link');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return (
    <Stack spacing={2}>
      {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

      {canEdit && (
        <Box component="form" onSubmit={handleAddLink}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 180 } }}>
              <InputLabel id="issue-link-type-label">Relationship</InputLabel>
              <Select
                labelId="issue-link-type-label"
                label="Relationship"
                value={linkType}
                onChange={(e) => setLinkType(e.target.value as IssueLinkType)}
              >
                {ISSUE_LINK_TYPES.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type.replace(/_/g, ' ')}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              label="Target Issue Key"
              placeholder="e.g., ENG-12"
              value={targetKey}
              onChange={(e) => setTargetKey(e.target.value)}
              fullWidth
            />
            <Button
              type="submit"
              variant="contained"
              startIcon={<LinkOutlined />}
              disabled={isCreating}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Link Issue
            </Button>
          </Stack>
        </Box>
      )}

      {isLoading ? (
        <Typography variant="body2" color="text.secondary">
          Loading linked issues...
        </Typography>
      ) : links.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No linked issues yet.
        </Typography>
      ) : (
        <Stack spacing={1.25}>
          {links.map((link) => (
            <Paper
              key={link.id}
              variant="outlined"
              sx={{ p: 1.5, borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <Stack
                direction="row"
                spacing={1.25}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap', minWidth: 0 }}
              >
                <Chip size="small" label={link.relationLabel} variant="outlined" />
                {link.relatedIssue ? (
                  <>
                    <IssueTypeBadge type={link.relatedIssue.type} />
                    <Button
                      size="small"
                      onClick={() => onSelectIssueKey?.(link.relatedIssue!.key)}
                      sx={{ fontWeight: 700, minWidth: 0, p: 0.25 }}
                    >
                      {link.relatedIssue.key}
                    </Button>
                    <Typography variant="body2">{link.relatedIssue.title}</Typography>
                    <Chip size="small" label={link.relatedIssue.statusName} />
                  </>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Deleted issue
                  </Typography>
                )}
              </Stack>

              {canEdit && (
                <IconButton
                  size="small"
                  color="error"
                  onClick={async () => {
                    try {
                      await deleteLink({ workspaceId, projectId, issueId, linkId: link.id }).unwrap();
                      toast.success('Issue link removed');
                    } catch (err) {
                      const msg = getApiErrorMessage(err, 'Failed to remove issue link');
                      setErrorMsg(msg);
                      toast.error(msg);
                    }
                  }}
                  aria-label="Remove issue link"
                >
                  <DeleteOutlined fontSize="small" />
                </IconButton>
              )}
            </Paper>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
