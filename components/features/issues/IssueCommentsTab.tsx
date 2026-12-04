'use client';

import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ReplyOutlined from '@mui/icons-material/ReplyOutlined';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import OutlinedInput from '@mui/material/OutlinedInput';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { formatDistanceToNow } from 'date-fns';
import { useState } from 'react';
import { RichTextContent, RichTextEditor } from '@/components/ui/RichTextEditor';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useToast } from '@/lib/hooks/useToast';
import {
  useCreateIssueCommentMutation,
  useDeleteIssueCommentMutation,
  useListIssueCommentsQuery,
  useToggleCommentReactionMutation,
  useUpdateIssueCommentMutation,
  type IssueCommentDto,
} from '@/store/api';

const REACTION_EMOJIS = ['👍', '🎉', '🚀', '👀', '❤️'];

interface WorkspaceMemberOption {
  userId: string;
  name: string;
}

interface IssueCommentsTabProps {
  workspaceId: string;
  projectId: string;
  issueId: string;
  currentUserId: string;
  canComment: boolean;
  canModerate: boolean;
  members: WorkspaceMemberOption[];
}

export function IssueCommentsTab({
  workspaceId,
  projectId,
  issueId,
  currentUserId,
  canComment,
  canModerate,
  members,
}: IssueCommentsTabProps) {
  const { data: comments = [], isLoading } = useListIssueCommentsQuery({
    workspaceId,
    projectId,
    issueId,
  });
  const toast = useToast();
  const [createComment, { isLoading: isCreating }] = useCreateIssueCommentMutation();
  const [updateComment, { isLoading: isUpdating }] = useUpdateIssueCommentMutation();
  const [deleteComment] = useDeleteIssueCommentMutation();
  const [toggleReaction] = useToggleCommentReactionMutation();

  const [newBody, setNewBody] = useState('');
  const [newMentions, setNewMentions] = useState<string[]>([]);
  const [replyTo, setReplyTo] = useState<IssueCommentDto | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmitNew = async () => {
    setErrorMsg(null);
    const plain = newBody.replace(/<[^>]+>/g, '').trim();
    if (!plain) {
      setErrorMsg('Please enter a comment before submitting');
      return;
    }

    try {
      await createComment({
        workspaceId,
        projectId,
        issueId,
        body: newBody,
        parentCommentId: replyTo?.id ?? null,
        mentionIds: newMentions,
      }).unwrap();
      setNewBody('');
      setNewMentions([]);
      setReplyTo(null);
      toast.success('Comment posted');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to post comment');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    setErrorMsg(null);
    try {
      await updateComment({
        workspaceId,
        projectId,
        issueId,
        commentId,
        body: editBody,
      }).unwrap();
      setEditingId(null);
      setEditBody('');
      toast.success('Comment updated');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to update comment');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (commentId: string) => {
    setErrorMsg(null);
    try {
      await deleteComment({ workspaceId, projectId, issueId, commentId }).unwrap();
      toast.success('Comment deleted');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to delete comment');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleReaction = async (commentId: string, emoji: string) => {
    try {
      await toggleReaction({ workspaceId, projectId, issueId, commentId, emoji }).unwrap();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to toggle reaction');
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const topLevel = comments.filter((c) => !c.parentCommentId);
  const repliesByParent = new Map<string, IssueCommentDto[]>();
  for (const c of comments) {
    if (c.parentCommentId) {
      const list = repliesByParent.get(c.parentCommentId) ?? [];
      list.push(c);
      repliesByParent.set(c.parentCommentId, list);
    }
  }

  const renderCommentCard = (comment: IssueCommentDto, isReply = false) => {
    const canEditThis = comment.author?.id === currentUserId || canModerate;
    const isEditing = editingId === comment.id;
    const childReplies = repliesByParent.get(comment.id) ?? [];

    return (
      <Box key={comment.id} sx={{ pl: isReply ? { xs: 2, sm: 4 } : 0 }}>
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: '18px' }}>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
              <Avatar sx={{ width: 28, height: 28, fontSize: '0.8rem' }}>
                {comment.author?.name?.charAt(0).toUpperCase() ?? '?'}
              </Avatar>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  {comment.author?.name ?? 'Unknown User'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                  {comment.editedAt ? ' (edited)' : ''}
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={0.5}>
              {canComment && !isReply && (
                <Tooltip title="Reply">
                  <IconButton
                    size="small"
                    onClick={() => setReplyTo(comment)}
                    aria-label="Reply to comment"
                  >
                    <ReplyOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {canEditThis && (
                <>
                  <Tooltip title="Edit">
                    <IconButton
                      size="small"
                      onClick={() => {
                        setEditingId(comment.id);
                        setEditBody(comment.body);
                      }}
                      aria-label="Edit comment"
                    >
                      <EditOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleDelete(comment.id)}
                      aria-label="Delete comment"
                    >
                      <DeleteOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </>
              )}
            </Stack>
          </Stack>

          {isEditing ? (
            <Stack spacing={1.5}>
              <RichTextEditor value={editBody} onChange={setEditBody} minHeight={90} />
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="contained"
                  disabled={isUpdating}
                  onClick={() => handleSaveEdit(comment.id)}
                >
                  Save
                </Button>
                <Button size="small" onClick={() => setEditingId(null)}>
                  Cancel
                </Button>
              </Stack>
            </Stack>
          ) : (
            <>
              <RichTextContent html={comment.body} />
              {comment.mentions.length > 0 && (
                <Stack direction="row" spacing={0.5} sx={{ mt: 1, flexWrap: 'wrap' }}>
                  {comment.mentions.map((m) => (
                    <Chip key={m.id} size="small" label={`@${m.name}`} variant="outlined" />
                  ))}
                </Stack>
              )}
            </>
          )}

          <Stack
            direction="row"
            spacing={0.75}
            sx={{ mt: 1.5, flexWrap: 'wrap', alignItems: 'center' }}
          >
            {comment.reactions.map((r) => (
              <Chip
                key={r.emoji}
                size="small"
                label={`${r.emoji} ${r.count}`}
                color={r.reactedByMe ? 'primary' : 'default'}
                variant={r.reactedByMe ? 'filled' : 'outlined'}
                onClick={canComment ? () => handleReaction(comment.id, r.emoji) : undefined}
              />
            ))}
            {canComment &&
              REACTION_EMOJIS.filter(
                (emoji) => !comment.reactions.some((r) => r.emoji === emoji),
              ).map((emoji) => (
                <Chip
                  key={emoji}
                  size="small"
                  label={emoji}
                  variant="outlined"
                  sx={{ opacity: 0.65, '&:hover': { opacity: 1 } }}
                  onClick={() => handleReaction(comment.id, emoji)}
                />
              ))}
          </Stack>
        </Paper>

        {childReplies.length > 0 && (
          <Stack spacing={1.5} sx={{ mt: 1.5 }}>
            {childReplies.map((reply) => renderCommentCard(reply, true))}
          </Stack>
        )}
      </Box>
    );
  };

  return (
    <Stack spacing={2.5}>
      {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

      {isLoading ? (
        <Typography variant="body2" color="text.secondary">
          Loading comments...
        </Typography>
      ) : topLevel.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No comments yet. Start the discussion below.
        </Typography>
      ) : (
        <Stack spacing={1.5}>{topLevel.map((comment) => renderCommentCard(comment))}</Stack>
      )}

      {canComment && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '18px' }}>
          <Stack spacing={1.5}>
            {replyTo && (
              <Alert
                severity="info"
                onClose={() => setReplyTo(null)}
              >
                Replying to {replyTo.author?.name ?? 'comment'}
              </Alert>
            )}
            <RichTextEditor value={newBody} onChange={setNewBody} minHeight={100} />

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
            >
              <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 220 } }}>
                <InputLabel id="comment-mentions-label">@Mention members</InputLabel>
                <Select
                  labelId="comment-mentions-label"
                  multiple
                  value={newMentions}
                  onChange={(e) =>
                    setNewMentions(
                      typeof e.target.value === 'string' ? [e.target.value] : e.target.value,
                    )
                  }
                  input={<OutlinedInput label="@Mention members" />}
                  renderValue={(selected) =>
                    selected
                      .map((id) => `@${members.find((m) => m.userId === id)?.name ?? id}`)
                      .join(', ')
                  }
                >
                  {members.map((m) => (
                    <MenuItem key={m.userId} value={m.userId}>
                      @{m.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Button
                variant="contained"
                disabled={isCreating}
                onClick={handleSubmitNew}
              >
                {isCreating ? 'Posting...' : replyTo ? 'Post Reply' : 'Post Comment'}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
