import { Types } from 'mongoose';
import { ConflictError, ForbiddenError, NotFoundError } from '@/lib/api/errors';
import {
  assertCanAssignRole,
  getRoleRankAndPermissions,
  type WorkspaceAccessContext,
} from '@/lib/auth/rbac';
import { generateUniqueSlug } from '@/lib/auth/slug';
import { DEFAULT_ROLE_KEYS } from '@/lib/config/constants';
import {
  DEFAULT_ROLE_DEFINITIONS,
  isDefaultRoleKey,
  type Permission,
} from '@/lib/config/permissions';
import { executePaginatedQuery } from '@/lib/db/pagination';
import type { PaginationQuery } from '@/lib/validation/common';
import { RoleModel } from '@/models/Role';
import { TeamModel } from '@/models/Team';
import { UserModel } from '@/models/User';
import { WorkspaceMemberModel } from '@/models/WorkspaceMember';
import { recordAuditLog } from '@/services/auditService';

export async function listWorkspaceMembers(
  ctx: WorkspaceAccessContext,
  query: PaginationQuery,
) {
  let matchingUserIds: Types.ObjectId[] | null = null;
  if (query.search) {
    const users = await UserModel.find({
      status: { $ne: 'deleted' },
      $or: [
        { name: { $regex: query.search, $options: 'i' } },
        { email: { $regex: query.search, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean();
    matchingUserIds = users.map((u) => u._id);
  }

  const filter = {
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    ...(matchingUserIds ? { userId: { $in: matchingUserIds } } : {}),
  };

  return executePaginatedQuery({
    page: query.page,
    limit: query.limit,
    countTotal: () => WorkspaceMemberModel.countDocuments(filter),
    fetchItems: async (skip, limit) => {
      const members = await WorkspaceMemberModel.find(filter)
        .sort({ joinedAt: query.sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      const userIds = members.map((m) => m.userId);
      const customRoleIds = members
        .map((m) => m.customRoleId)
        .filter((id): id is Types.ObjectId => Boolean(id));

      const [users, customRoles] = await Promise.all([
        UserModel.find({ _id: { $in: userIds } })
          .select('name email avatarUrl jobTitle availability status lastActiveAt')
          .lean(),
        customRoleIds.length > 0
          ? RoleModel.find({ _id: { $in: customRoleIds } }).lean()
          : Promise.resolve([]),
      ]);

      const userMap = new Map(users.map((u) => [u._id.toString(), u]));
      const roleMap = new Map(customRoles.map((r) => [r._id.toString(), r]));

      return members.map((member) => {
        const user = userMap.get(member.userId.toString());
        const customRole = member.customRoleId
          ? roleMap.get(member.customRoleId.toString())
          : undefined;
        const roleName = customRole
          ? customRole.name
          : isDefaultRoleKey(member.roleKey)
            ? DEFAULT_ROLE_DEFINITIONS[member.roleKey].name
            : member.roleKey;

        return {
          id: member._id.toString(),
          userId: member.userId.toString(),
          roleKey: member.roleKey,
          roleName,
          customRoleId: member.customRoleId?.toString() ?? null,
          permissionOverrides: member.permissionOverrides,
          joinedAt: member.joinedAt.toISOString(),
          user: user
            ? {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                avatarUrl: user.avatarUrl,
                jobTitle: user.jobTitle,
                availability: user.availability,
                status: user.status,
                lastActiveAt: user.lastActiveAt ? user.lastActiveAt.toISOString() : null,
              }
            : null,
        };
      });
    },
  });
}

export async function updateWorkspaceMemberRole(
  ctx: WorkspaceAccessContext,
  memberId: string,
  input: {
    roleKey?: string;
    customRoleId?: string | null;
    permissionOverrides?: { allow: Permission[]; deny: Permission[] };
  },
) {
  if (!Types.ObjectId.isValid(memberId)) {
    throw new NotFoundError('Workspace member not found');
  }

  const member = await WorkspaceMemberModel.findOne({
    _id: new Types.ObjectId(memberId),
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  });
  if (!member) {
    throw new NotFoundError('Workspace member not found');
  }

  const currentRoleInfo = await getRoleRankAndPermissions(
    ctx.workspace._id,
    member.roleKey,
    member.customRoleId,
  );
  if (currentRoleInfo.rank > ctx.rank) {
    throw new ForbiddenError('Cannot modify a member with higher privileges than your own');
  }

  const previous = {
    roleKey: member.roleKey,
    customRoleId: member.customRoleId?.toString() ?? null,
    permissionOverrides: member.permissionOverrides,
  };

  if (input.roleKey !== undefined || input.customRoleId !== undefined) {
    const nextCustomRoleId =
      input.customRoleId === null
        ? null
        : input.customRoleId
          ? new Types.ObjectId(input.customRoleId)
          : member.customRoleId;
    const nextRoleKey = input.roleKey ?? member.roleKey;

    const targetRole = await getRoleRankAndPermissions(
      ctx.workspace._id,
      nextRoleKey,
      nextCustomRoleId,
    );
    assertCanAssignRole(ctx.rank, targetRole.rank);

    if (
      member.roleKey === 'workspace_admin' &&
      targetRole.customRole?.key !== 'workspace_admin' &&
      nextRoleKey !== 'workspace_admin'
    ) {
      const adminCount = await WorkspaceMemberModel.countDocuments({
        workspaceId: ctx.workspace._id,
        roleKey: { $in: ['workspace_admin', 'organization_admin', 'super_admin'] },
      });
      if (adminCount <= 1) {
        throw new ConflictError('Workspace must retain at least one workspace administrator');
      }
    }

    member.roleKey = targetRole.customRole ? targetRole.customRole.key : nextRoleKey;
    member.customRoleId = targetRole.customRole ? targetRole.customRole._id : null;
  }

  if (input.permissionOverrides) {
    member.permissionOverrides = input.permissionOverrides;
  }

  await member.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'workspace.member_role_updated',
    entityType: 'workspace_member',
    entityId: member._id.toString(),
    previousValue: previous,
    newValue: {
      roleKey: member.roleKey,
      customRoleId: member.customRoleId?.toString() ?? null,
      permissionOverrides: member.permissionOverrides,
    },
  });

  return {
    id: member._id.toString(),
    roleKey: member.roleKey,
    customRoleId: member.customRoleId?.toString() ?? null,
    permissionOverrides: member.permissionOverrides,
  };
}

export async function removeWorkspaceMember(ctx: WorkspaceAccessContext, memberId: string) {
  if (!Types.ObjectId.isValid(memberId)) {
    throw new NotFoundError('Workspace member not found');
  }

  const member = await WorkspaceMemberModel.findOne({
    _id: new Types.ObjectId(memberId),
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  });
  if (!member) {
    throw new NotFoundError('Workspace member not found');
  }

  if (member.roleKey === 'workspace_admin') {
    const adminCount = await WorkspaceMemberModel.countDocuments({
      workspaceId: ctx.workspace._id,
      roleKey: { $in: ['workspace_admin', 'organization_admin', 'super_admin'] },
    });
    if (adminCount <= 1) {
      throw new ConflictError('Cannot remove the last administrator from the workspace');
    }
  }

  await Promise.all([
    WorkspaceMemberModel.deleteOne({ _id: member._id }),
    TeamModel.updateMany(
      { workspaceId: ctx.workspace._id },
      { $pull: { memberIds: member.userId } },
    ),
  ]);

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'workspace.member_removed',
    entityType: 'workspace_member',
    entityId: member._id.toString(),
    previousValue: { userId: member.userId.toString(), roleKey: member.roleKey },
  });

  return { removed: true };
}

export async function listWorkspaceRoles(ctx: WorkspaceAccessContext) {
  const customRoles = await RoleModel.find({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  })
    .sort({ rank: -1, name: 1 })
    .lean();

  const builtIn = DEFAULT_ROLE_KEYS.map((key) => {
    const def = DEFAULT_ROLE_DEFINITIONS[key];
    return {
      id: key,
      key: def.key,
      name: def.name,
      description: def.description,
      permissions: [...def.permissions],
      rank: def.rank,
      isSystem: true,
    };
  });

  const custom = customRoles.map((role) => ({
    id: role._id.toString(),
    key: role.key,
    name: role.name,
    description: role.description,
    permissions: role.permissions,
    rank: role.rank,
    isSystem: false,
  }));

  return [...builtIn, ...custom];
}

export async function createCustomRole(
  ctx: WorkspaceAccessContext,
  input: {
    name: string;
    key?: string;
    description?: string;
    permissions: Permission[];
    rank: number;
  },
) {
  assertCanAssignRole(ctx.rank, input.rank);

  const key =
    input.key?.toLowerCase() ||
    (await generateUniqueSlug(input.name, async (candidate) =>
      Boolean(
        isDefaultRoleKey(candidate) ||
          (await RoleModel.exists({ workspaceId: ctx.workspace._id, key: candidate })),
      ),
    ));

  if (isDefaultRoleKey(key) || (await RoleModel.exists({ workspaceId: ctx.workspace._id, key }))) {
    throw new ConflictError(`Role key "${key}" already exists in this workspace`);
  }

  const role = await RoleModel.create({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    key,
    name: input.name.trim(),
    description: input.description?.trim(),
    permissions: Array.from(new Set(input.permissions)),
    rank: input.rank,
    isSystem: false,
  });

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'role.created',
    entityType: 'role',
    entityId: role._id.toString(),
    newValue: { key: role.key, name: role.name, permissions: role.permissions },
  });

  return {
    id: role._id.toString(),
    key: role.key,
    name: role.name,
    description: role.description,
    permissions: role.permissions,
    rank: role.rank,
    isSystem: false,
  };
}

export async function updateCustomRole(
  ctx: WorkspaceAccessContext,
  roleId: string,
  input: {
    name?: string;
    description?: string;
    permissions?: Permission[];
    rank?: number;
  },
) {
  if (!Types.ObjectId.isValid(roleId)) {
    throw new NotFoundError('Custom role not found');
  }

  const role = await RoleModel.findOne({
    _id: new Types.ObjectId(roleId),
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  });
  if (!role) {
    throw new NotFoundError('Custom role not found');
  }
  if (role.isSystem) {
    throw new ForbiddenError('Built-in system roles cannot be modified');
  }

  if (input.rank !== undefined) {
    assertCanAssignRole(ctx.rank, input.rank);
    role.rank = input.rank;
  }
  if (input.name !== undefined) role.name = input.name.trim();
  if (input.description !== undefined) role.description = input.description.trim();
  if (input.permissions !== undefined) role.permissions = Array.from(new Set(input.permissions));

  await role.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'role.updated',
    entityType: 'role',
    entityId: role._id.toString(),
    newValue: { name: role.name, permissions: role.permissions, rank: role.rank },
  });

  return {
    id: role._id.toString(),
    key: role.key,
    name: role.name,
    description: role.description,
    permissions: role.permissions,
    rank: role.rank,
    isSystem: false,
  };
}

export async function deleteCustomRole(ctx: WorkspaceAccessContext, roleId: string) {
  if (!Types.ObjectId.isValid(roleId)) {
    throw new NotFoundError('Custom role not found');
  }

  const role = await RoleModel.findOne({
    _id: new Types.ObjectId(roleId),
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  });
  if (!role) {
    throw new NotFoundError('Custom role not found');
  }

  const inUse = await WorkspaceMemberModel.countDocuments({
    workspaceId: ctx.workspace._id,
    customRoleId: role._id,
  });
  if (inUse > 0) {
    throw new ConflictError('Reassign members using this role before deleting it');
  }

  await RoleModel.deleteOne({ _id: role._id });

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'role.deleted',
    entityType: 'role',
    entityId: role._id.toString(),
    previousValue: { key: role.key, name: role.name },
  });

  return { deleted: true };
}

export async function listWorkspaceTeams(ctx: WorkspaceAccessContext) {
  const teams = await TeamModel.find({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  })
    .sort({ name: 1 })
    .lean();

  const userIds = Array.from(
    new Set(
      teams.flatMap((t) => [
        ...(t.leadId ? [t.leadId] : []),
        ...t.memberIds,
      ]),
    ),
  );
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('name email avatarUrl')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return teams.map((team) => ({
    id: team._id.toString(),
    name: team.name,
    slug: team.slug,
    description: team.description,
    lead: team.leadId ? userMap.get(team.leadId.toString()) ?? null : null,
    memberIds: team.memberIds.map((id) => id.toString()),
    members: team.memberIds
      .map((id) => userMap.get(id.toString()))
      .filter((u): u is NonNullable<typeof u> => Boolean(u))
      .map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        avatarUrl: u.avatarUrl,
      })),
    createdAt: team.createdAt.toISOString(),
  }));
}

async function assertWorkspaceUsersExist(
  workspaceId: Types.ObjectId,
  userIds: string[],
): Promise<Types.ObjectId[]> {
  if (userIds.length === 0) return [];
  const objectIds = Array.from(new Set(userIds)).map((id) => new Types.ObjectId(id));
  const count = await WorkspaceMemberModel.countDocuments({
    workspaceId,
    userId: { $in: objectIds },
  });
  if (count !== objectIds.length) {
    throw new NotFoundError('One or more selected users are not members of this workspace');
  }
  return objectIds;
}

export async function createTeam(
  ctx: WorkspaceAccessContext,
  input: {
    name: string;
    slug?: string;
    description?: string;
    leadId?: string | null;
    memberIds: string[];
  },
) {
  const combinedIds = input.leadId
    ? [...input.memberIds, input.leadId]
    : input.memberIds;
  await assertWorkspaceUsersExist(ctx.workspace._id, combinedIds);

  const slug =
    input.slug?.toLowerCase() ||
    (await generateUniqueSlug(input.name, async (candidate) =>
      Boolean(await TeamModel.exists({ workspaceId: ctx.workspace._id, slug: candidate })),
    ));

  if (await TeamModel.exists({ workspaceId: ctx.workspace._id, slug })) {
    throw new ConflictError('A team with this slug already exists in the workspace');
  }

  const memberObjectIds = Array.from(
    new Set(combinedIds.map((id) => new Types.ObjectId(id))),
  );

  const team = await TeamModel.create({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    name: input.name.trim(),
    slug,
    description: input.description?.trim(),
    leadId: input.leadId ? new Types.ObjectId(input.leadId) : null,
    memberIds: memberObjectIds,
  });

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'team.created',
    entityType: 'team',
    entityId: team._id.toString(),
    newValue: { name: team.name, slug: team.slug },
  });

  return {
    id: team._id.toString(),
    name: team.name,
    slug: team.slug,
    description: team.description,
    memberIds: team.memberIds.map((id) => id.toString()),
  };
}

export async function updateTeam(
  ctx: WorkspaceAccessContext,
  teamId: string,
  input: {
    name?: string;
    description?: string;
    leadId?: string | null;
    memberIds?: string[];
  },
) {
  if (!Types.ObjectId.isValid(teamId)) {
    throw new NotFoundError('Team not found');
  }

  const team = await TeamModel.findOne({
    _id: new Types.ObjectId(teamId),
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  });
  if (!team) {
    throw new NotFoundError('Team not found');
  }

  if (input.memberIds !== undefined) {
    team.memberIds = await assertWorkspaceUsersExist(ctx.workspace._id, input.memberIds);
  }
  if (input.leadId !== undefined) {
    if (input.leadId === null) {
      team.leadId = null;
    } else {
      await assertWorkspaceUsersExist(ctx.workspace._id, [input.leadId]);
      team.leadId = new Types.ObjectId(input.leadId);
    }
  }
  if (input.name !== undefined) team.name = input.name.trim();
  if (input.description !== undefined) team.description = input.description.trim();

  await team.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'team.updated',
    entityType: 'team',
    entityId: team._id.toString(),
    newValue: { name: team.name, memberCount: team.memberIds.length },
  });

  return {
    id: team._id.toString(),
    name: team.name,
    slug: team.slug,
    description: team.description,
    leadId: team.leadId?.toString() ?? null,
    memberIds: team.memberIds.map((id) => id.toString()),
  };
}

export async function deleteTeam(ctx: WorkspaceAccessContext, teamId: string) {
  if (!Types.ObjectId.isValid(teamId)) {
    throw new NotFoundError('Team not found');
  }

  const deleted = await TeamModel.findOneAndDelete({
    _id: new Types.ObjectId(teamId),
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
  });
  if (!deleted) {
    throw new NotFoundError('Team not found');
  }

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'team.deleted',
    entityType: 'team',
    entityId: deleted._id.toString(),
    previousValue: { name: deleted.name, slug: deleted.slug },
  });

  return { deleted: true };
}
