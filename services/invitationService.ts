import { Types } from 'mongoose';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/lib/api/errors';
import { generateOpaqueToken, hashToken } from '@/lib/auth/crypto';
import {
  assertCanAssignRole,
  getRoleRankAndPermissions,
  type AuthenticatedContext,
  type WorkspaceAccessContext,
} from '@/lib/auth/rbac';
import { connectToDatabase, withTransaction } from '@/lib/db/mongoose';
import { InvitationModel } from '@/models/Invitation';
import { OrganizationModel } from '@/models/Organization';
import { OrganizationMemberModel } from '@/models/OrganizationMember';
import { UserModel } from '@/models/User';
import { WorkspaceModel } from '@/models/Workspace';
import { WorkspaceMemberModel } from '@/models/WorkspaceMember';
import { recordAuditLog } from '@/services/auditService';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createWorkspaceInvitation(
  ctx: WorkspaceAccessContext,
  input: {
    email: string;
    roleKey: string;
    customRoleId?: string | null;
  },
) {
  const email = input.email.toLowerCase().trim();
  const customRoleObjId = input.customRoleId ? new Types.ObjectId(input.customRoleId) : null;

  const targetRole = await getRoleRankAndPermissions(
    ctx.workspace._id,
    input.roleKey,
    customRoleObjId,
  );
  assertCanAssignRole(ctx.rank, targetRole.rank);

  const existingUser = await UserModel.findOne({ email, status: 'active' }).lean();
  if (existingUser) {
    const alreadyMember = await WorkspaceMemberModel.exists({
      workspaceId: ctx.workspace._id,
      userId: existingUser._id,
    });
    if (alreadyMember) {
      throw new ConflictError('This user is already a member of the workspace');
    }
  }

  // Revoke previous pending invitations for the same email in this workspace before issuing a fresh link.
  await InvitationModel.updateMany(
    {
      workspaceId: ctx.workspace._id,
      email,
      status: 'pending',
    },
    { $set: { status: 'revoked', respondedAt: new Date() } },
  );

  const { rawToken, tokenHash } = generateOpaqueToken();
  const resolvedRoleKey = targetRole.customRole ? targetRole.customRole.key : input.roleKey;

  const invitation = await InvitationModel.create({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    email,
    roleKey: resolvedRoleKey,
    customRoleId: targetRole.customRole?._id ?? null,
    tokenHash,
    invitedById: ctx.userId,
    status: 'pending',
    expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
  });

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'invitation.created',
    entityType: 'invitation',
    entityId: invitation._id.toString(),
    newValue: { email, roleKey: resolvedRoleKey },
  });

  return {
    invitation: {
      id: invitation._id.toString(),
      email: invitation.email,
      roleKey: invitation.roleKey,
      status: invitation.status,
      expiresAt: invitation.expiresAt.toISOString(),
    },
    invitePath: `/invitations/${rawToken}`,
  };
}

export async function listWorkspaceInvitations(ctx: WorkspaceAccessContext) {
  const invitations = await InvitationModel.find({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const inviterIds = Array.from(new Set(invitations.map((i) => i.invitedById)));
  const inviters = await UserModel.find({ _id: { $in: inviterIds } })
    .select('name email')
    .lean();
  const inviterMap = new Map(inviters.map((u) => [u._id.toString(), u]));

  return invitations.map((inv) => ({
    id: inv._id.toString(),
    email: inv.email,
    roleKey: inv.roleKey,
    status: inv.status,
    expiresAt: inv.expiresAt.toISOString(),
    createdAt: inv.createdAt.toISOString(),
    invitedBy: inviterMap.get(inv.invitedById.toString()) ?? null,
  }));
}

export async function revokeWorkspaceInvitation(
  ctx: WorkspaceAccessContext,
  invitationId: string,
) {
  if (!Types.ObjectId.isValid(invitationId)) {
    throw new NotFoundError('Invitation not found');
  }

  const invitation = await InvitationModel.findOne({
    _id: new Types.ObjectId(invitationId),
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  });
  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }

  invitation.status = 'revoked';
  invitation.respondedAt = new Date();
  await invitation.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'invitation.revoked',
    entityType: 'invitation',
    entityId: invitation._id.toString(),
    previousValue: { email: invitation.email },
  });

  return { revoked: true };
}

export async function getInvitationByToken(rawToken: string) {
  await connectToDatabase();
  const tokenHash = hashToken(rawToken);
  const invitation = await InvitationModel.findOne({ tokenHash }).lean();

  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }

  const [organization, workspace, inviter] = await Promise.all([
    OrganizationModel.findById(invitation.organizationId).select('name slug').lean(),
    WorkspaceModel.findById(invitation.workspaceId).select('name slug').lean(),
    UserModel.findById(invitation.invitedById).select('name email').lean(),
  ]);

  const effectiveStatus =
    invitation.status === 'pending' && invitation.expiresAt.getTime() < Date.now()
      ? 'expired'
      : invitation.status;

  return {
    id: invitation._id.toString(),
    email: invitation.email,
    roleKey: invitation.roleKey,
    status: effectiveStatus,
    expiresAt: invitation.expiresAt.toISOString(),
    organization: organization
      ? { id: organization._id.toString(), name: organization.name, slug: organization.slug }
      : null,
    workspace: workspace
      ? { id: workspace._id.toString(), name: workspace.name, slug: workspace.slug }
      : null,
    invitedBy: inviter ? { name: inviter.name, email: inviter.email } : null,
  };
}

export async function acceptInvitation(rawToken: string, userCtx: AuthenticatedContext) {
  await connectToDatabase();
  const tokenHash = hashToken(rawToken);
  const invitation = await InvitationModel.findOne({ tokenHash });

  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }
  if (invitation.status !== 'pending') {
    throw new ConflictError(`Invitation has already been ${invitation.status}`);
  }
  if (invitation.expiresAt.getTime() < Date.now()) {
    invitation.status = 'expired';
    await invitation.save();
    throw new ValidationError('This invitation has expired');
  }
  if (invitation.email !== userCtx.user.email.toLowerCase()) {
    throw new ForbiddenError('This invitation was issued for a different email address');
  }

  const workspace = await WorkspaceModel.findOne({
    _id: invitation.workspaceId,
    archivedAt: null,
  });
  if (!workspace) {
    throw new NotFoundError('Target workspace no longer exists');
  }

  await withTransaction(async (session) => {
    await OrganizationMemberModel.updateOne(
      {
        organizationId: invitation.organizationId,
        userId: userCtx.userId,
      },
      {
        $setOnInsert: {
          organizationId: invitation.organizationId,
          userId: userCtx.userId,
          roleKey: 'developer',
          joinedAt: new Date(),
        },
      },
      { upsert: true, session },
    );

    await WorkspaceMemberModel.updateOne(
      {
        workspaceId: invitation.workspaceId,
        userId: userCtx.userId,
      },
      {
        $setOnInsert: {
          organizationId: invitation.organizationId,
          workspaceId: invitation.workspaceId,
          userId: userCtx.userId,
          roleKey: invitation.roleKey,
          customRoleId: invitation.customRoleId ?? null,
          joinedAt: new Date(),
        },
      },
      { upsert: true, session },
    );

    invitation.status = 'accepted';
    invitation.respondedAt = new Date();
    await invitation.save({ session });

    await UserModel.updateOne(
      { _id: userCtx.userId },
      { $set: { lastWorkspaceId: invitation.workspaceId } },
      { session },
    );

    await recordAuditLog({
      organizationId: invitation.organizationId,
      workspaceId: invitation.workspaceId,
      actorId: userCtx.userId,
      action: 'invitation.accepted',
      entityType: 'invitation',
      entityId: invitation._id.toString(),
      newValue: { email: invitation.email, roleKey: invitation.roleKey },
      session,
    });
  });

  return {
    accepted: true,
    workspaceSlug: workspace.slug,
  };
}

export async function rejectInvitation(rawToken: string, userCtx: AuthenticatedContext) {
  await connectToDatabase();
  const tokenHash = hashToken(rawToken);
  const invitation = await InvitationModel.findOne({ tokenHash });

  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }
  if (invitation.status !== 'pending') {
    throw new ConflictError(`Invitation has already been ${invitation.status}`);
  }
  if (invitation.email !== userCtx.user.email.toLowerCase()) {
    throw new ForbiddenError('This invitation was issued for a different email address');
  }

  invitation.status = 'rejected';
  invitation.respondedAt = new Date();
  await invitation.save();

  await recordAuditLog({
    organizationId: invitation.organizationId,
    workspaceId: invitation.workspaceId,
    actorId: userCtx.userId,
    action: 'invitation.rejected',
    entityType: 'invitation',
    entityId: invitation._id.toString(),
  });

  return { rejected: true };
}
