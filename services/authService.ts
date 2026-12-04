import { ConflictError } from '@/lib/api/errors';
import { hashPassword } from '@/lib/auth/crypto';
import { generateUniqueSlug } from '@/lib/auth/slug';
import { connectToDatabase, withTransaction } from '@/lib/db/mongoose';
import { OrganizationModel } from '@/models/Organization';
import { OrganizationMemberModel } from '@/models/OrganizationMember';
import { UserModel } from '@/models/User';
import { WorkspaceModel } from '@/models/Workspace';
import { WorkspaceMemberModel } from '@/models/WorkspaceMember';
import { recordAuditLog } from '@/services/auditService';

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
  organizationName?: string;
  workspaceName?: string;
}

export async function registerUser(input: RegisterUserInput) {
  await connectToDatabase();

  const existing = await UserModel.findOne({ email: input.email }).lean();
  if (existing && existing.status !== 'deleted') {
    throw new ConflictError('An account with this email address already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const orgName = input.organizationName?.trim() || `${input.name.trim()}'s Organization`;
  const wsName = input.workspaceName?.trim() || 'General Workspace';

  const orgSlug = await generateUniqueSlug(orgName, async (candidate) =>
    Boolean(await OrganizationModel.exists({ slug: candidate })),
  );
  const wsSlug = await generateUniqueSlug(wsName, async (candidate) =>
    Boolean(await WorkspaceModel.exists({ slug: candidate })),
  );

  const created = await withTransaction(async (session) => {
    const [user] = await UserModel.create(
      [
        {
          name: input.name.trim(),
          email: input.email,
          passwordHash,
          status: 'active',
        },
      ],
      { session },
    );

    const [organization] = await OrganizationModel.create(
      [
        {
          name: orgName,
          slug: orgSlug,
          ownerId: user._id,
        },
      ],
      { session },
    );

    await OrganizationMemberModel.create(
      [
        {
          organizationId: organization._id,
          userId: user._id,
          roleKey: 'organization_admin',
        },
      ],
      { session },
    );

    const [workspace] = await WorkspaceModel.create(
      [
        {
          organizationId: organization._id,
          name: wsName,
          slug: wsSlug,
          createdById: user._id,
        },
      ],
      { session },
    );

    await WorkspaceMemberModel.create(
      [
        {
          organizationId: organization._id,
          workspaceId: workspace._id,
          userId: user._id,
          roleKey: 'workspace_admin',
        },
      ],
      { session },
    );

    user.lastWorkspaceId = workspace._id;
    await user.save({ session });

    await recordAuditLog({
      organizationId: organization._id,
      workspaceId: workspace._id,
      actorId: user._id,
      action: 'user.registered',
      entityType: 'user',
      entityId: user._id.toString(),
      newValue: { email: user.email, organizationSlug: organization.slug, workspaceSlug: workspace.slug },
      session,
    });

    return { user, organization, workspace };
  });

  return {
    user: {
      id: created.user._id.toString(),
      name: created.user.name,
      email: created.user.email,
    },
    organization: {
      id: created.organization._id.toString(),
      name: created.organization.name,
      slug: created.organization.slug,
    },
    workspace: {
      id: created.workspace._id.toString(),
      name: created.workspace.name,
      slug: created.workspace.slug,
    },
  };
}
