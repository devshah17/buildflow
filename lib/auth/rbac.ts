import { Types } from 'mongoose';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '@/lib/api/errors';
import { auth } from '@/lib/auth/auth';
import {
  assertCanAssignRole,
  hasPermission,
  resolveEffectivePermissions,
  type EffectiveRoleResult,
} from '@/lib/auth/permissionsEngine';
import {
  DEFAULT_ROLE_DEFINITIONS,
  isDefaultRoleKey,
  type Permission,
} from '@/lib/config/permissions';
import { connectToDatabase } from '@/lib/db/mongoose';
import { OrganizationModel, type IOrganization } from '@/models/Organization';
import { OrganizationMemberModel, type IOrganizationMember } from '@/models/OrganizationMember';
import { RoleModel, type IRole } from '@/models/Role';
import { ProjectModel, type IProject } from '@/models/Project';
import { ProjectMemberModel, type IProjectMember } from '@/models/ProjectMember';
import { UserModel, type IUser } from '@/models/User';
import { WorkspaceModel, type IWorkspace } from '@/models/Workspace';
import { WorkspaceMemberModel, type IWorkspaceMember } from '@/models/WorkspaceMember';

export {
  assertCanAssignRole,
  hasPermission,
  resolveEffectivePermissions,
  type EffectiveRoleResult,
};

export async function getRoleRankAndPermissions(
  workspaceId: Types.ObjectId,
  roleKey: string,
  customRoleId?: Types.ObjectId | null,
): Promise<{ rank: number; permissions: readonly Permission[]; customRole: IRole | null }> {
  if (customRoleId) {
    const customRole = await RoleModel.findOne({ _id: customRoleId, workspaceId });
    if (!customRole) {
      throw new NotFoundError('Custom role not found in this workspace');
    }
    return {
      rank: customRole.rank,
      permissions: customRole.permissions,
      customRole,
    };
  }

  if (isDefaultRoleKey(roleKey)) {
    const def = DEFAULT_ROLE_DEFINITIONS[roleKey];
    return { rank: def.rank, permissions: def.permissions, customRole: null };
  }

  const customByKey = await RoleModel.findOne({ workspaceId, key: roleKey });
  if (!customByKey) {
    throw new NotFoundError(`Role "${roleKey}" not found`);
  }
  return {
    rank: customByKey.rank,
    permissions: customByKey.permissions,
    customRole: customByKey,
  };
}

export interface AuthenticatedContext {
  user: IUser;
  userId: Types.ObjectId;
}

const ACTIVITY_THROTTLE_MS = 5 * 60 * 1000;

/**
 * Validates the current NextAuth session against MongoDB user state and sessionVersion.
 */
export async function requireAuthUser(): Promise<AuthenticatedContext> {
  const session = await auth();
  if (!session?.user?.id || !Types.ObjectId.isValid(session.user.id)) {
    throw new UnauthorizedError('Authentication required');
  }

  await connectToDatabase();
  const user = await UserModel.findById(session.user.id);
  if (!user || user.status !== 'active') {
    throw new UnauthorizedError('Your account is no longer active');
  }

  if (user.sessionVersion !== session.user.sessionVersion) {
    throw new UnauthorizedError('Session has expired. Please sign in again.');
  }

  const now = Date.now();
  if (!user.lastActiveAt || now - user.lastActiveAt.getTime() > ACTIVITY_THROTTLE_MS) {
    void UserModel.updateOne({ _id: user._id }, { $set: { lastActiveAt: new Date() } }).catch(
      () => undefined,
    );
  }

  return {
    user,
    userId: user._id,
  };
}

export interface OrganizationAccessContext extends AuthenticatedContext {
  organization: IOrganization;
  orgMember: IOrganizationMember;
  permissions: Set<Permission>;
  rank: number;
}

/**
 * Verifies tenant membership in an organization and enforces an optional permission check.
 */
export async function requireOrganizationAccess(
  userCtx: AuthenticatedContext,
  orgIdOrSlug: string,
  requiredPermission?: Permission,
): Promise<OrganizationAccessContext> {
  await connectToDatabase();
  const query = Types.ObjectId.isValid(orgIdOrSlug)
    ? { _id: new Types.ObjectId(orgIdOrSlug), archivedAt: null }
    : { slug: orgIdOrSlug.toLowerCase(), archivedAt: null };

  const organization = await OrganizationModel.findOne(query);
  if (!organization) {
    throw new NotFoundError('Organization not found');
  }

  const orgMember = await OrganizationMemberModel.findOne({
    organizationId: organization._id,
    userId: userCtx.userId,
  });

  if (!orgMember) {
    throw new ForbiddenError('You do not have access to this organization');
  }

  const resolved = resolveEffectivePermissions({ orgRoleKey: orgMember.roleKey });
  if (requiredPermission && !hasPermission(resolved.permissions, requiredPermission)) {
    throw new ForbiddenError(`Missing required permission: ${requiredPermission}`);
  }

  return {
    ...userCtx,
    organization,
    orgMember,
    permissions: resolved.permissions,
    rank: resolved.rank,
  };
}

export interface WorkspaceAccessContext extends AuthenticatedContext {
  organization: IOrganization;
  workspace: IWorkspace;
  orgMember: IOrganizationMember | null;
  workspaceMember: IWorkspaceMember | null;
  permissions: Set<Permission>;
  rank: number;
  roleKey: string;
}

/**
 * Verifies workspace membership (or org-admin inheritance) and enforces an optional permission check.
 */
export async function requireWorkspaceAccess(
  userCtx: AuthenticatedContext,
  workspaceIdOrSlug: string,
  requiredPermission?: Permission,
): Promise<WorkspaceAccessContext> {
  await connectToDatabase();
  const query = Types.ObjectId.isValid(workspaceIdOrSlug)
    ? { _id: new Types.ObjectId(workspaceIdOrSlug), archivedAt: null }
    : { slug: workspaceIdOrSlug.toLowerCase(), archivedAt: null };

  const workspace = await WorkspaceModel.findOne(query);
  if (!workspace) {
    throw new NotFoundError('Workspace not found');
  }

  const [organization, orgMember, workspaceMember] = await Promise.all([
    OrganizationModel.findOne({ _id: workspace.organizationId, archivedAt: null }),
    OrganizationMemberModel.findOne({
      organizationId: workspace.organizationId,
      userId: userCtx.userId,
    }),
    WorkspaceMemberModel.findOne({
      workspaceId: workspace._id,
      userId: userCtx.userId,
    }),
  ]);

  if (!organization) {
    throw new NotFoundError('Parent organization not found');
  }

  const isOrgAdmin =
    orgMember?.roleKey === 'super_admin' || orgMember?.roleKey === 'organization_admin';

  if (!workspaceMember && !isOrgAdmin) {
    throw new ForbiddenError('You do not have access to this workspace');
  }

  let customRole: IRole | null = null;
  if (workspaceMember?.customRoleId) {
    customRole = await RoleModel.findOne({
      _id: workspaceMember.customRoleId,
      workspaceId: workspace._id,
    });
  } else if (workspaceMember && !isDefaultRoleKey(workspaceMember.roleKey)) {
    customRole = await RoleModel.findOne({
      workspaceId: workspace._id,
      key: workspaceMember.roleKey,
    });
  }

  const resolved = resolveEffectivePermissions({
    orgRoleKey: orgMember?.roleKey,
    workspaceRoleKey: workspaceMember?.roleKey,
    customRole,
    overrides: workspaceMember?.permissionOverrides,
  });

  if (requiredPermission && !hasPermission(resolved.permissions, requiredPermission)) {
    throw new ForbiddenError(`Missing required permission: ${requiredPermission}`);
  }

  return {
    ...userCtx,
    organization,
    workspace,
    orgMember,
    workspaceMember,
    permissions: resolved.permissions,
    rank: resolved.rank,
    roleKey: resolved.roleKey,
  };
}

export interface ProjectAccessContext extends WorkspaceAccessContext {
  project: IProject;
  projectMember: IProjectMember | null;
}

/**
 * Verifies project visibility, project-specific membership/overrides, and optional permission.
 */
export async function requireProjectAccess(
  wsCtx: WorkspaceAccessContext,
  projectIdOrKey: string,
  requiredPermission?: Permission,
): Promise<ProjectAccessContext> {
  const query = Types.ObjectId.isValid(projectIdOrKey)
    ? { _id: new Types.ObjectId(projectIdOrKey), workspaceId: wsCtx.workspace._id }
    : { key: projectIdOrKey.toUpperCase(), workspaceId: wsCtx.workspace._id };

  const project = await ProjectModel.findOne(query);
  if (!project) {
    throw new NotFoundError('Project not found');
  }

  const projectMember = await ProjectMemberModel.findOne({
    projectId: project._id,
    userId: wsCtx.userId,
  });

  const isAdmin = wsCtx.rank >= 80;
  if (project.visibility === 'private' && !projectMember && !isAdmin) {
    throw new ForbiddenError('You do not have access to this private project');
  }

  let effectivePermissions = wsCtx.permissions;
  let effectiveRank = wsCtx.rank;
  let effectiveRoleKey = wsCtx.roleKey;

  if (projectMember) {
    const projectRole = await getRoleRankAndPermissions(
      wsCtx.workspace._id,
      projectMember.roleKey,
      projectMember.customRoleId,
    );
    const merged = resolveEffectivePermissions({
      orgRoleKey: wsCtx.orgMember?.roleKey,
      workspaceRoleKey: wsCtx.workspaceMember?.roleKey,
      projectPermissions: projectRole.permissions,
      overrides: projectMember.permissionOverrides,
    });
    effectivePermissions = merged.permissions;
    effectiveRank = Math.max(effectiveRank, projectRole.rank);
    effectiveRoleKey = projectMember.roleKey;
  }

  if (requiredPermission && !hasPermission(effectivePermissions, requiredPermission)) {
    throw new ForbiddenError(`Missing required project permission: ${requiredPermission}`);
  }

  return {
    ...wsCtx,
    project,
    projectMember,
    permissions: effectivePermissions,
    rank: effectiveRank,
    roleKey: effectiveRoleKey,
  };
}
