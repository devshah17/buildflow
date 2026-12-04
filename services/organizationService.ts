import { Types } from 'mongoose';
import { ConflictError, ForbiddenError, NotFoundError } from '@/lib/api/errors';
import { assertCanAssignRole, type OrganizationAccessContext } from '@/lib/auth/rbac';
import { generateUniqueSlug } from '@/lib/auth/slug';
import { type DefaultRoleKey } from '@/lib/config/constants';
import { DEFAULT_ROLE_DEFINITIONS } from '@/lib/config/permissions';
import { connectToDatabase, withTransaction } from '@/lib/db/mongoose';
import { OrganizationModel, type OrganizationSettings } from '@/models/Organization';
import { OrganizationMemberModel } from '@/models/OrganizationMember';
import { UserModel } from '@/models/User';
import { WorkspaceModel } from '@/models/Workspace';
import { WorkspaceMemberModel } from '@/models/WorkspaceMember';
import { recordAuditLog } from '@/services/auditService';

export async function listUserOrganizations(userId: Types.ObjectId) {
  await connectToDatabase();
  const memberships = await OrganizationMemberModel.find({ userId }).lean();
  if (memberships.length === 0) {
    return [];
  }

  const orgIds = memberships.map((m) => m.organizationId);
  const orgs = await OrganizationModel.find({ _id: { $in: orgIds }, archivedAt: null })
    .sort({ createdAt: 1 })
    .lean();

  const roleByOrgId = new Map(memberships.map((m) => [m.organizationId.toString(), m.roleKey]));

  return orgs.map((org) => ({
    id: org._id.toString(),
    name: org.name,
    slug: org.slug,
    description: org.description,
    plan: org.plan,
    settings: org.settings,
    roleKey: roleByOrgId.get(org._id.toString()) ?? 'viewer',
    createdAt: org.createdAt.toISOString(),
  }));
}

export async function createOrganization(
  userId: Types.ObjectId,
  input: { name: string; slug?: string; description?: string },
) {
  await connectToDatabase();

  let slug = input.slug?.toLowerCase();
  if (slug) {
    if (await OrganizationModel.exists({ slug })) {
      throw new ConflictError('An organization with this slug already exists');
    }
  } else {
    slug = await generateUniqueSlug(input.name, async (candidate) =>
      Boolean(await OrganizationModel.exists({ slug: candidate })),
    );
  }

  const wsSlug = await generateUniqueSlug(`${input.name}-general`, async (candidate) =>
    Boolean(await WorkspaceModel.exists({ slug: candidate })),
  );

  const created = await withTransaction(async (session) => {
    const [organization] = await OrganizationModel.create(
      [
        {
          name: input.name.trim(),
          slug,
          description: input.description?.trim(),
          ownerId: userId,
        },
      ],
      { session },
    );

    await OrganizationMemberModel.create(
      [
        {
          organizationId: organization._id,
          userId,
          roleKey: 'organization_admin',
        },
      ],
      { session },
    );

    const [workspace] = await WorkspaceModel.create(
      [
        {
          organizationId: organization._id,
          name: 'General',
          slug: wsSlug,
          createdById: userId,
        },
      ],
      { session },
    );

    await WorkspaceMemberModel.create(
      [
        {
          organizationId: organization._id,
          workspaceId: workspace._id,
          userId,
          roleKey: 'workspace_admin',
        },
      ],
      { session },
    );

    await recordAuditLog({
      organizationId: organization._id,
      workspaceId: workspace._id,
      actorId: userId,
      action: 'organization.created',
      entityType: 'organization',
      entityId: organization._id.toString(),
      newValue: { name: organization.name, slug: organization.slug },
      session,
    });

    return { organization, workspace };
  });

  return {
    organization: {
      id: created.organization._id.toString(),
      name: created.organization.name,
      slug: created.organization.slug,
      description: created.organization.description,
      plan: created.organization.plan,
      settings: created.organization.settings,
    },
    defaultWorkspace: {
      id: created.workspace._id.toString(),
      name: created.workspace.name,
      slug: created.workspace.slug,
    },
  };
}

export async function getOrganizationDetails(ctx: OrganizationAccessContext) {
  const [memberCount, workspaces] = await Promise.all([
    OrganizationMemberModel.countDocuments({ organizationId: ctx.organization._id }),
    WorkspaceModel.find({ organizationId: ctx.organization._id, archivedAt: null })
      .sort({ name: 1 })
      .lean(),
  ]);

  return {
    id: ctx.organization._id.toString(),
    name: ctx.organization.name,
    slug: ctx.organization.slug,
    description: ctx.organization.description,
    plan: ctx.organization.plan,
    settings: ctx.organization.settings,
    roleKey: ctx.orgMember.roleKey,
    permissions: Array.from(ctx.permissions),
    memberCount,
    workspaces: workspaces.map((ws) => ({
      id: ws._id.toString(),
      name: ws.name,
      slug: ws.slug,
      description: ws.description,
      settings: ws.settings,
    })),
  };
}

export async function updateOrganization(
  ctx: OrganizationAccessContext,
  input: {
    name?: string;
    description?: string;
    settings?: Partial<OrganizationSettings>;
  },
) {
  const previous = {
    name: ctx.organization.name,
    description: ctx.organization.description,
    settings: { ...ctx.organization.settings },
  };

  if (input.name !== undefined) ctx.organization.name = input.name.trim();
  if (input.description !== undefined) ctx.organization.description = input.description.trim();
  if (input.settings) {
    ctx.organization.settings = {
      ...ctx.organization.settings,
      ...input.settings,
    };
  }

  await ctx.organization.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    actorId: ctx.userId,
    action: 'organization.updated',
    entityType: 'organization',
    entityId: ctx.organization._id.toString(),
    previousValue: previous,
    newValue: {
      name: ctx.organization.name,
      description: ctx.organization.description,
      settings: ctx.organization.settings,
    },
  });

  return {
    id: ctx.organization._id.toString(),
    name: ctx.organization.name,
    slug: ctx.organization.slug,
    description: ctx.organization.description,
    plan: ctx.organization.plan,
    settings: ctx.organization.settings,
  };
}

export async function listOrganizationMembers(ctx: OrganizationAccessContext) {
  const members = await OrganizationMemberModel.find({ organizationId: ctx.organization._id })
    .sort({ joinedAt: 1 })
    .lean();
  const userIds = members.map((m) => m.userId);
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('name email avatarUrl status')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return members.map((member) => {
    const user = userMap.get(member.userId.toString());
    return {
      id: member._id.toString(),
      userId: member.userId.toString(),
      roleKey: member.roleKey,
      isOwner: ctx.organization.ownerId.equals(member.userId),
      joinedAt: member.joinedAt.toISOString(),
      user: user
        ? {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl,
            status: user.status,
          }
        : null,
    };
  });
}

export async function updateOrganizationMemberRole(
  ctx: OrganizationAccessContext,
  memberId: string,
  roleKey: DefaultRoleKey,
) {
  if (!Types.ObjectId.isValid(memberId)) {
    throw new NotFoundError('Organization member not found');
  }

  const member = await OrganizationMemberModel.findOne({
    _id: new Types.ObjectId(memberId),
    organizationId: ctx.organization._id,
  });
  if (!member) {
    throw new NotFoundError('Organization member not found');
  }

  if (ctx.organization.ownerId.equals(member.userId) && roleKey !== 'organization_admin' && roleKey !== 'super_admin') {
    throw new ForbiddenError('Organization owner must remain an Organization Admin');
  }

  const targetRank = DEFAULT_ROLE_DEFINITIONS[roleKey].rank;
  assertCanAssignRole(ctx.rank, targetRank);

  const previousRole = member.roleKey;
  member.roleKey = roleKey;
  await member.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    actorId: ctx.userId,
    action: 'organization.member_role_updated',
    entityType: 'organization_member',
    entityId: member._id.toString(),
    previousValue: { roleKey: previousRole },
    newValue: { roleKey },
  });

  return { id: member._id.toString(), roleKey: member.roleKey };
}
