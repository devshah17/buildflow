import { Types } from 'mongoose';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/lib/api/errors';
import type { ProjectAccessContext } from '@/lib/auth/rbac';
import { ISSUE_LINK_TYPES, type IssueLinkType } from '@/lib/config/constants';
import { withTransaction } from '@/lib/db/mongoose';
import type {
  CreateCommentInput,
  CreateComponentInput,
  CreateIssueLinkInput,
  CreateLabelInput,
  UpdateCommentInput,
} from '@/lib/validation/issue';
import { sanitizeRichText } from '@/lib/validation/sanitize';
import { ComponentModel } from '@/models/Component';
import { IssueModel } from '@/models/Issue';
import { IssueCommentModel, type IIssueComment } from '@/models/IssueComment';
import { IssueLinkModel } from '@/models/IssueLink';
import { LabelModel } from '@/models/Label';
import {
  assertWorkspaceUsers,
  loadUserSummaryMap,
  recordIssueActivity,
  resolveProjectIssue,
  type UserSummary,
} from '@/services/issueHelpers';

const INVERSE_LINK_LABELS: Record<IssueLinkType, string> = {
  blocks: 'is blocked by',
  is_blocked_by: 'blocks',
  relates_to: 'relates to',
  duplicates: 'is duplicated by',
  is_duplicated_by: 'duplicates',
  depends_on: 'is depended on by',
};

function serializeComment(
  comment: Pick<
    IIssueComment,
    | '_id'
    | 'issueId'
    | 'authorId'
    | 'parentCommentId'
    | 'body'
    | 'mentions'
    | 'reactions'
    | 'editedAt'
    | 'createdAt'
    | 'updatedAt'
  >,
  userMap: Map<string, UserSummary>,
  currentUserId: string,
) {
  return {
    id: comment._id.toString(),
    issueId: comment.issueId.toString(),
    parentCommentId: comment.parentCommentId ? comment.parentCommentId.toString() : null,
    body: comment.body,
    author: userMap.get(comment.authorId.toString()) ?? null,
    mentions: (comment.mentions ?? [])
      .map((id) => userMap.get(id.toString()))
      .filter((u): u is UserSummary => Boolean(u)),
    reactions: (comment.reactions ?? []).map((r) => ({
      emoji: r.emoji,
      count: r.userIds.length,
      reactedByMe: r.userIds.some((u) => u.toString() === currentUserId),
    })),
    editedAt: comment.editedAt ? comment.editedAt.toISOString() : null,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

export async function listIssueComments(ctx: ProjectAccessContext, issueIdOrKey: string) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  const comments = await IssueCommentModel.find({ issueId: issue._id })
    .sort({ createdAt: 1 })
    .lean();

  const userIds: Types.ObjectId[] = [];
  for (const c of comments) {
    userIds.push(c.authorId);
    for (const m of c.mentions ?? []) userIds.push(m);
  }
  const userMap = await loadUserSummaryMap(userIds);
  const currentUserId = ctx.userId.toString();

  return comments.map((c) => serializeComment(c, userMap, currentUserId));
}

export async function createComment(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  input: CreateCommentInput,
) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  const cleanBody = sanitizeRichText(input.body);
  if (!cleanBody) {
    throw new ValidationError('Comment cannot be empty');
  }

  let parentCommentId: Types.ObjectId | null = null;
  if (input.parentCommentId) {
    const parent = await IssueCommentModel.findOne({
      _id: new Types.ObjectId(input.parentCommentId),
      issueId: issue._id,
    }).lean();
    if (!parent) {
      throw new ValidationError('Parent comment not found on this issue');
    }
    parentCommentId = parent._id;
  }

  const mentionObjectIds =
    input.mentionIds && input.mentionIds.length > 0
      ? await assertWorkspaceUsers(ctx.organization._id, ctx.workspace._id, input.mentionIds)
      : [];

  const comment = await withTransaction(async (session) => {
    const [created] = await IssueCommentModel.create(
      [
        {
          organizationId: ctx.organization._id,
          workspaceId: ctx.workspace._id,
          projectId: ctx.project._id,
          issueId: issue._id,
          authorId: ctx.userId,
          parentCommentId,
          body: cleanBody,
          mentions: mentionObjectIds,
          reactions: [],
        },
      ],
      { session },
    );

    await recordIssueActivity({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      issueId: issue._id,
      actorId: ctx.userId,
      action: 'comment.added',
      toValue: created._id.toString(),
      session,
    });

    return created;
  });

  const userMap = await loadUserSummaryMap([comment.authorId, ...comment.mentions]);
  return serializeComment(comment, userMap, ctx.userId.toString());
}

export async function updateComment(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  commentId: string,
  input: UpdateCommentInput,
) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  if (!Types.ObjectId.isValid(commentId)) {
    throw new NotFoundError('Comment not found');
  }
  const comment = await IssueCommentModel.findOne({
    _id: new Types.ObjectId(commentId),
    issueId: issue._id,
  });
  if (!comment) {
    throw new NotFoundError('Comment not found');
  }

  const isAuthor = comment.authorId.equals(ctx.userId);
  if (!isAuthor && !ctx.permissions.has('comments:moderate')) {
    throw new ForbiddenError('You can only edit your own comments');
  }

  const cleanBody = sanitizeRichText(input.body);
  if (!cleanBody) {
    throw new ValidationError('Comment cannot be empty');
  }

  if (input.mentionIds !== undefined) {
    comment.mentions =
      input.mentionIds.length > 0
        ? await assertWorkspaceUsers(ctx.organization._id, ctx.workspace._id, input.mentionIds)
        : [];
  }
  comment.body = cleanBody;
  comment.editedAt = new Date();
  await comment.save();

  await recordIssueActivity({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    issueId: issue._id,
    actorId: ctx.userId,
    action: 'comment.edited',
    toValue: comment._id.toString(),
  });

  const userMap = await loadUserSummaryMap([comment.authorId, ...comment.mentions]);
  return serializeComment(comment, userMap, ctx.userId.toString());
}

export async function deleteComment(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  commentId: string,
) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  if (!Types.ObjectId.isValid(commentId)) {
    throw new NotFoundError('Comment not found');
  }
  const comment = await IssueCommentModel.findOne({
    _id: new Types.ObjectId(commentId),
    issueId: issue._id,
  });
  if (!comment) {
    throw new NotFoundError('Comment not found');
  }

  const isAuthor = comment.authorId.equals(ctx.userId);
  if (!isAuthor && !ctx.permissions.has('comments:moderate')) {
    throw new ForbiddenError('You do not have permission to delete this comment');
  }

  await withTransaction(async (session) => {
    await IssueCommentModel.deleteMany(
      { $or: [{ _id: comment._id }, { parentCommentId: comment._id }] },
      { session },
    );

    await recordIssueActivity({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      issueId: issue._id,
      actorId: ctx.userId,
      action: 'comment.deleted',
      fromValue: comment._id.toString(),
      session,
    });
  });

  return { deleted: true };
}

export async function toggleCommentReaction(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  commentId: string,
  emoji: string,
) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  if (!Types.ObjectId.isValid(commentId)) {
    throw new NotFoundError('Comment not found');
  }
  const comment = await IssueCommentModel.findOne({
    _id: new Types.ObjectId(commentId),
    issueId: issue._id,
  });
  if (!comment) {
    throw new NotFoundError('Comment not found');
  }

  const existing = comment.reactions.find((r) => r.emoji === emoji);
  if (!existing) {
    comment.reactions.push({ emoji, userIds: [ctx.userId] });
  } else {
    const alreadyReacted = existing.userIds.some((u) => u.equals(ctx.userId));
    if (alreadyReacted) {
      existing.userIds = existing.userIds.filter((u) => !u.equals(ctx.userId));
      if (existing.userIds.length === 0) {
        comment.reactions = comment.reactions.filter((r) => r.emoji !== emoji);
      }
    } else {
      existing.userIds.push(ctx.userId);
    }
  }

  await comment.save();
  const userMap = await loadUserSummaryMap([comment.authorId, ...comment.mentions]);
  return serializeComment(comment, userMap, ctx.userId.toString());
}

export async function listIssueLinks(ctx: ProjectAccessContext, issueIdOrKey: string) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  const links = await IssueLinkModel.find({
    workspaceId: ctx.workspace._id,
    $or: [{ sourceIssueId: issue._id }, { targetIssueId: issue._id }],
  })
    .sort({ createdAt: -1 })
    .lean();

  const relatedIds = links.map((l) =>
    l.sourceIssueId.equals(issue._id) ? l.targetIssueId : l.sourceIssueId,
  );
  const relatedIssues = await IssueModel.find({ _id: { $in: relatedIds } })
    .select('key title type statusName statusCategory priority')
    .lean();
  const issueMap = new Map(relatedIssues.map((i) => [i._id.toString(), i]));

  return links.map((link) => {
    const isOutbound = link.sourceIssueId.equals(issue._id);
    const otherId = isOutbound ? link.targetIssueId : link.sourceIssueId;
    const other = issueMap.get(otherId.toString());
    const relationLabel = isOutbound
      ? link.linkType.replace(/_/g, ' ')
      : INVERSE_LINK_LABELS[link.linkType];

    return {
      id: link._id.toString(),
      linkType: link.linkType,
      direction: isOutbound ? ('outbound' as const) : ('inbound' as const),
      relationLabel,
      relatedIssue: other
        ? {
            id: other._id.toString(),
            key: other.key,
            title: other.title,
            type: other.type,
            statusName: other.statusName,
            statusCategory: other.statusCategory,
            priority: other.priority,
          }
        : null,
      createdAt: link.createdAt.toISOString(),
    };
  });
}

export async function createIssueLink(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  input: CreateIssueLinkInput,
) {
  if (!ISSUE_LINK_TYPES.includes(input.linkType)) {
    throw new ValidationError('Unsupported link type');
  }
  const source = await resolveProjectIssue(ctx, issueIdOrKey);

  const targetQuery = Types.ObjectId.isValid(input.targetIssueIdOrKey)
    ? { _id: new Types.ObjectId(input.targetIssueIdOrKey), workspaceId: ctx.workspace._id }
    : { key: input.targetIssueIdOrKey.toUpperCase().trim(), workspaceId: ctx.workspace._id };
  const target = await IssueModel.findOne(targetQuery);
  if (!target) {
    throw new NotFoundError('Target issue not found in this workspace');
  }
  if (target._id.equals(source._id)) {
    throw new ValidationError('Cannot link an issue to itself');
  }

  const duplicate = await IssueLinkModel.exists({
    sourceIssueId: source._id,
    targetIssueId: target._id,
    linkType: input.linkType,
  });
  if (duplicate) {
    throw new ConflictError('This issue link already exists');
  }

  const link = await withTransaction(async (session) => {
    const [created] = await IssueLinkModel.create(
      [
        {
          organizationId: ctx.organization._id,
          workspaceId: ctx.workspace._id,
          sourceIssueId: source._id,
          targetIssueId: target._id,
          linkType: input.linkType,
          createdById: ctx.userId,
        },
      ],
      { session },
    );

    await recordIssueActivity({
      organizationId: ctx.organization._id,
      workspaceId: ctx.workspace._id,
      projectId: ctx.project._id,
      issueId: source._id,
      actorId: ctx.userId,
      action: 'issue.linked',
      field: input.linkType,
      toValue: target.key,
      session,
    });

    return created;
  });

  return {
    id: link._id.toString(),
    linkType: link.linkType,
    direction: 'outbound' as const,
    relationLabel: link.linkType.replace(/_/g, ' '),
    relatedIssue: {
      id: target._id.toString(),
      key: target.key,
      title: target.title,
      type: target.type,
      statusName: target.statusName,
      statusCategory: target.statusCategory,
      priority: target.priority,
    },
    createdAt: link.createdAt.toISOString(),
  };
}

export async function deleteIssueLink(
  ctx: ProjectAccessContext,
  issueIdOrKey: string,
  linkId: string,
) {
  const issue = await resolveProjectIssue(ctx, issueIdOrKey);
  if (!Types.ObjectId.isValid(linkId)) {
    throw new NotFoundError('Issue link not found');
  }

  const deleted = await IssueLinkModel.findOneAndDelete({
    _id: new Types.ObjectId(linkId),
    workspaceId: ctx.workspace._id,
    $or: [{ sourceIssueId: issue._id }, { targetIssueId: issue._id }],
  });
  if (!deleted) {
    throw new NotFoundError('Issue link not found');
  }

  await recordIssueActivity({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    issueId: issue._id,
    actorId: ctx.userId,
    action: 'issue.unlinked',
    field: deleted.linkType,
    fromValue: deleted._id.toString(),
  });

  return { deleted: true };
}

export async function listProjectLabels(ctx: ProjectAccessContext) {
  const labels = await LabelModel.find({
    workspaceId: ctx.workspace._id,
    $or: [{ projectId: ctx.project._id }, { projectId: null }],
  })
    .sort({ name: 1 })
    .lean();

  return labels.map((l) => ({
    id: l._id.toString(),
    name: l.name,
    color: l.color,
    description: l.description ?? '',
    isGlobal: !l.projectId,
  }));
}

export async function createLabel(ctx: ProjectAccessContext, input: CreateLabelInput) {
  const existing = await LabelModel.exists({
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    name: input.name,
  });
  if (existing) {
    throw new ConflictError(`Label "${input.name}" already exists in this project`);
  }

  const created = await LabelModel.create({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    name: input.name,
    color: input.color,
    description: input.description,
  });

  return {
    id: created._id.toString(),
    name: created.name,
    color: created.color,
    description: created.description ?? '',
    isGlobal: false,
  };
}

export async function deleteLabel(ctx: ProjectAccessContext, labelId: string) {
  if (!Types.ObjectId.isValid(labelId)) {
    throw new NotFoundError('Label not found');
  }
  const labelOid = new Types.ObjectId(labelId);
  const deleted = await withTransaction(async (session) => {
    const doc = await LabelModel.findOneAndDelete(
      { _id: labelOid, projectId: ctx.project._id },
      { session },
    );
    if (!doc) {
      throw new NotFoundError('Label not found in this project');
    }
    await IssueModel.updateMany(
      { projectId: ctx.project._id },
      { $pull: { labelIds: labelOid } },
      { session },
    );
    return doc;
  });

  return { deleted: true, id: deleted._id.toString() };
}

export async function listProjectComponents(ctx: ProjectAccessContext) {
  const components = await ComponentModel.find({ projectId: ctx.project._id })
    .sort({ name: 1 })
    .lean();
  const leadMap = await loadUserSummaryMap(components.map((c) => c.leadId));

  return components.map((c) => ({
    id: c._id.toString(),
    name: c.name,
    description: c.description ?? '',
    lead: c.leadId ? leadMap.get(c.leadId.toString()) ?? null : null,
  }));
}

export async function createComponent(ctx: ProjectAccessContext, input: CreateComponentInput) {
  if (input.leadId) {
    await assertWorkspaceUsers(ctx.organization._id, ctx.workspace._id, [input.leadId]);
  }
  const existing = await ComponentModel.exists({
    projectId: ctx.project._id,
    name: input.name,
  });
  if (existing) {
    throw new ConflictError(`Component "${input.name}" already exists in this project`);
  }

  const created = await ComponentModel.create({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    projectId: ctx.project._id,
    name: input.name,
    description: input.description,
    leadId: input.leadId ? new Types.ObjectId(input.leadId) : null,
  });

  const leadMap = await loadUserSummaryMap([created.leadId]);
  return {
    id: created._id.toString(),
    name: created.name,
    description: created.description ?? '',
    lead: created.leadId ? leadMap.get(created.leadId.toString()) ?? null : null,
  };
}

export async function deleteComponent(ctx: ProjectAccessContext, componentId: string) {
  if (!Types.ObjectId.isValid(componentId)) {
    throw new NotFoundError('Component not found');
  }
  const compOid = new Types.ObjectId(componentId);
  const deleted = await withTransaction(async (session) => {
    const doc = await ComponentModel.findOneAndDelete(
      { _id: compOid, projectId: ctx.project._id },
      { session },
    );
    if (!doc) {
      throw new NotFoundError('Component not found');
    }
    await IssueModel.updateMany(
      { projectId: ctx.project._id },
      { $pull: { componentIds: compOid } },
      { session },
    );
    return doc;
  });

  return { deleted: true, id: deleted._id.toString() };
}
