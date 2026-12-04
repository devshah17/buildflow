import type { Types } from 'mongoose';
import { ConflictError } from '@/lib/api/errors';
import {
  requireOrganizationAccess,
  requireWorkspaceAccess,
  type AuthenticatedContext,
  type WorkspaceAccessContext,
} from '@/lib/auth/rbac';
import { generateUniqueSlug } from '@/lib/auth/slug';
import { connectToDatabase, withTransaction } from '@/lib/db/mongoose';
import { executePaginatedQuery } from '@/lib/db/pagination';
import type { PaginationQuery } from '@/lib/validation/common';
import { AuditLogModel } from '@/models/AuditLog';
import { OrganizationModel } from '@/models/Organization';
import { OrganizationMemberModel } from '@/models/OrganizationMember';
import { UserModel } from '@/models/User';
import { WorkspaceModel, type WorkspaceSettings } from '@/models/Workspace';
import { WorkspaceMemberModel } from '@/models/WorkspaceMember';
import { recordAuditLog } from '@/services/auditService';

export async function listUserWorkspaces(userId: Types.ObjectId) {
  await connectToDatabase();
  const [wsMemberships, orgMemberships] = await Promise.all([
    WorkspaceMemberModel.find({ userId }).lean(),
    OrganizationMemberModel.find({
      userId,
      roleKey: { $in: ['super_admin', 'organization_admin'] },
    }).lean(),
  ]);

  const directWsIds = wsMemberships.map((m) => m.workspaceId);
  const adminOrgIds = orgMemberships.map((m) => m.organizationId);

  const workspaces = await WorkspaceModel.find({
    archivedAt: null,
    $or: [{ _id: { $in: directWsIds } }, { organizationId: { $in: adminOrgIds } }],
  })
    .sort({ name: 1 })
    .lean();

  if (workspaces.length === 0) {
    return [];
  }

  const orgIds = Array.from(new Set(workspaces.map((w) => w.organizationId)));
  const orgs = await OrganizationModel.find({ _id: { $in: orgIds }, archivedAt: null }).lean();
  const orgMap = new Map(orgs.map((o) => [o._id.toString(), o]));
  const wsRoleMap = new Map(wsMemberships.map((m) => [m.workspaceId.toString(), m.roleKey]));

  return workspaces
    .filter((ws) => orgMap.has(ws.organizationId.toString()))
    .map((ws) => {
      const org = orgMap.get(ws.organizationId.toString())!;
      return {
        id: ws._id.toString(),
        name: ws.name,
        slug: ws.slug,
        description: ws.description,
        settings: ws.settings,
        roleKey: wsRoleMap.get(ws._id.toString()) ?? 'organization_admin',
        organization: {
          id: org._id.toString(),
          name: org.name,
          slug: org.slug,
        },
        createdAt: ws.createdAt.toISOString(),
      };
    });
}

export async function createWorkspace(
  userCtx: AuthenticatedContext,
  input: {
    organizationId: string;
    name: string;
    slug?: string;
    description?: string;
    timezone?: string;
    visibility?: 'private' | 'organization';
  },
) {
  const orgCtx = await requireOrganizationAccess(
    userCtx,
    input.organizationId,
    'workspace:manage',
  );

  let slug = input.slug?.toLowerCase();
  if (slug) {
    if (await WorkspaceModel.exists({ slug })) {
      throw new ConflictError('A workspace with this slug already exists');
    }
  } else {
    slug = await generateUniqueSlug(input.name, async (candidate) =>
      Boolean(await WorkspaceModel.exists({ slug: candidate })),
    );
  }

  const workspace = await withTransaction(async (session) => {
    const [created] = await WorkspaceModel.create(
      [
        {
          organizationId: orgCtx.organization._id,
          name: input.name.trim(),
          slug,
          description: input.description?.trim(),
          createdById: userCtx.userId,
          settings: {
            defaultRoleKey: orgCtx.organization.settings.defaultWorkspaceRole,
            timezone: input.timezone ?? 'UTC',
            visibility: input.visibility ?? 'organization',
          },
        },
      ],
      { session },
    );

    await WorkspaceMemberModel.create(
      [
        {
          organizationId: orgCtx.organization._id,
          workspaceId: created._id,
          userId: userCtx.userId,
          roleKey: 'workspace_admin',
        },
      ],
      { session },
    );

    await recordAuditLog({
      organizationId: orgCtx.organization._id,
      workspaceId: created._id,
      actorId: userCtx.userId,
      action: 'workspace.created',
      entityType: 'workspace',
      entityId: created._id.toString(),
      newValue: { name: created.name, slug: created.slug },
      session,
    });

    return created;
  });

  return {
    id: workspace._id.toString(),
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description,
    settings: workspace.settings,
    organizationId: workspace.organizationId.toString(),
  };
}

export function serializeWorkspaceContext(ctx: WorkspaceAccessContext) {
  return {
    workspace: {
      id: ctx.workspace._id.toString(),
      name: ctx.workspace.name,
      slug: ctx.workspace.slug,
      description: ctx.workspace.description,
      settings: ctx.workspace.settings,
    },
    organization: {
      id: ctx.organization._id.toString(),
      name: ctx.organization.name,
      slug: ctx.organization.slug,
    },
    roleKey: ctx.roleKey,
    rank: ctx.rank,
    permissions: Array.from(ctx.permissions),
  };
}

export async function updateWorkspace(
  ctx: WorkspaceAccessContext,
  input: {
    name?: string;
    description?: string;
    settings?: Partial<WorkspaceSettings>;
  },
) {
  const previous = {
    name: ctx.workspace.name,
    description: ctx.workspace.description,
    settings: { ...ctx.workspace.settings },
  };

  if (input.name !== undefined) ctx.workspace.name = input.name.trim();
  if (input.description !== undefined) ctx.workspace.description = input.description.trim();
  if (input.settings) {
    ctx.workspace.settings = {
      ...ctx.workspace.settings,
      ...input.settings,
    };
  }

  await ctx.workspace.save();

  await recordAuditLog({
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    actorId: ctx.userId,
    action: 'workspace.updated',
    entityType: 'workspace',
    entityId: ctx.workspace._id.toString(),
    previousValue: previous,
    newValue: {
      name: ctx.workspace.name,
      description: ctx.workspace.description,
      settings: ctx.workspace.settings,
    },
  });

  return serializeWorkspaceContext(ctx);
}

export async function switchActiveWorkspace(
  userCtx: AuthenticatedContext,
  workspaceIdOrSlug: string,
) {
  const wsCtx = await requireWorkspaceAccess(userCtx, workspaceIdOrSlug, 'workspace:read');
  await UserModel.updateOne(
    { _id: userCtx.userId },
    { $set: { lastWorkspaceId: wsCtx.workspace._id } },
  );
  return serializeWorkspaceContext(wsCtx);
}

export async function listWorkspaceActivity(
  ctx: WorkspaceAccessContext,
  query: PaginationQuery,
) {
  const filter = {
    organizationId: ctx.organization._id,
    workspaceId: ctx.workspace._id,
    ...(query.search
      ? {
          $or: [
            { action: { $regex: query.search, $options: 'i' } },
            { entityType: { $regex: query.search, $options: 'i' } },
          ],
        }
      : {}),
  };

  return executePaginatedQuery({
    page: query.page,
    limit: query.limit,
    countTotal: () => AuditLogModel.countDocuments(filter),
    fetchItems: async (skip, limit) => {
      const logs = await AuditLogModel.find(filter)
        .sort({ createdAt: query.sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      const actorIds = Array.from(new Set(logs.map((l) => l.actorId)));
      const actors = await UserModel.find({ _id: { $in: actorIds } })
        .select('name email avatarUrl')
        .lean();
      const actorMap = new Map(actors.map((a) => [a._id.toString(), a]));

      return logs.map((log) => {
        const actor = actorMap.get(log.actorId.toString());
        return {
          id: log._id.toString(),
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          previousValue: log.previousValue,
          newValue: log.newValue,
          createdAt: log.createdAt.toISOString(),
          actor: actor
            ? {
                id: actor._id.toString(),
                name: actor.name,
                email: actor.email,
                avatarUrl: actor.avatarUrl,
              }
            : null,
        };
      });
    },
  });
}
