import type { Types } from 'mongoose';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/api/errors';
import { hashPassword, verifyPassword } from '@/lib/auth/crypto';
import { connectToDatabase } from '@/lib/db/mongoose';
import { OrganizationModel } from '@/models/Organization';
import { OrganizationMemberModel } from '@/models/OrganizationMember';
import { TeamModel } from '@/models/Team';
import { UserModel, type IUser, type UserAvailability } from '@/models/User';
import { WorkspaceModel } from '@/models/Workspace';
import { WorkspaceMemberModel } from '@/models/WorkspaceMember';

export interface SafeUserDto {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  jobTitle?: string;
  timezone: string;
  emailVerifiedAt: string | null;
  status: string;
  availability: UserAvailability;
  availabilityMessage?: string;
  lastActiveAt: string | null;
  lastWorkspaceId: string | null;
  hasPassword: boolean;
  oauthProviders: string[];
  createdAt: string;
}

export function serializeUser(user: IUser, hasPassword: boolean): SafeUserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || undefined,
    jobTitle: user.jobTitle || undefined,
    timezone: user.timezone,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    status: user.status,
    availability: user.availability,
    availabilityMessage: user.availabilityMessage || undefined,
    lastActiveAt: user.lastActiveAt ? user.lastActiveAt.toISOString() : null,
    lastWorkspaceId: user.lastWorkspaceId ? user.lastWorkspaceId.toString() : null,
    hasPassword,
    oauthProviders: user.oauthAccounts.map((acc) => acc.provider),
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getUserProfile(userId: Types.ObjectId) {
  await connectToDatabase();
  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user || user.status !== 'active') {
    throw new NotFoundError('User not found');
  }

  return serializeUser(user, Boolean(user.passwordHash));
}

export async function updateUserProfile(
  userId: Types.ObjectId,
  input: {
    name?: string;
    avatarUrl?: string;
    jobTitle?: string;
    timezone?: string;
    availability?: UserAvailability;
    availabilityMessage?: string;
  },
) {
  await connectToDatabase();
  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user || user.status !== 'active') {
    throw new NotFoundError('User not found');
  }

  if (input.name !== undefined) user.name = input.name;
  if (input.avatarUrl !== undefined) user.avatarUrl = input.avatarUrl || undefined;
  if (input.jobTitle !== undefined) user.jobTitle = input.jobTitle || undefined;
  if (input.timezone !== undefined) user.timezone = input.timezone;
  if (input.availability !== undefined) user.availability = input.availability;
  if (input.availabilityMessage !== undefined) {
    user.availabilityMessage = input.availabilityMessage || undefined;
  }

  await user.save();
  return serializeUser(user, Boolean(user.passwordHash));
}

export async function changeUserPassword(
  userId: Types.ObjectId,
  currentPassword: string,
  newPassword: string,
) {
  await connectToDatabase();
  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user || user.status !== 'active') {
    throw new NotFoundError('User not found');
  }

  if (user.passwordHash) {
    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      throw new ValidationError('Current password is incorrect');
    }
  }

  user.passwordHash = await hashPassword(newPassword);
  user.sessionVersion += 1;
  await user.save();

  return { changed: true };
}

export async function deactivateUserAccount(userId: Types.ObjectId, password?: string) {
  await connectToDatabase();
  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user || user.status !== 'active') {
    throw new NotFoundError('User not found');
  }

  if (user.passwordHash) {
    if (!password || !(await verifyPassword(password, user.passwordHash))) {
      throw new ValidationError('Valid password is required to deactivate your account');
    }
  }

  user.status = 'deactivated';
  user.availability = 'offline';
  user.sessionVersion += 1;
  await user.save();

  return { deactivated: true };
}

export async function deleteUserAccount(userId: Types.ObjectId, password?: string) {
  await connectToDatabase();
  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user || user.status === 'deleted') {
    throw new NotFoundError('User not found');
  }

  if (user.passwordHash) {
    if (!password || !(await verifyPassword(password, user.passwordHash))) {
      throw new ValidationError('Valid password is required to delete your account');
    }
  }

  const ownedOrgs = await OrganizationModel.find({ ownerId: user._id, archivedAt: null }).lean();
  for (const org of ownedOrgs) {
    const otherMembers = await OrganizationMemberModel.countDocuments({
      organizationId: org._id,
      userId: { $ne: user._id },
    });
    if (otherMembers > 0) {
      throw new ConflictError(
        `Transfer ownership of organization "${org.name}" before deleting your account`,
      );
    }
  }

  await Promise.all([
    WorkspaceMemberModel.deleteMany({ userId: user._id }),
    OrganizationMemberModel.deleteMany({ userId: user._id }),
    TeamModel.updateMany({ memberIds: user._id }, { $pull: { memberIds: user._id } }),
    TeamModel.updateMany({ leadId: user._id }, { $set: { leadId: null } }),
  ]);

  // Remove orphaned single-owner orgs and workspaces when the sole member deletes their account
  if (ownedOrgs.length > 0) {
    const ownedOrgIds = ownedOrgs.map((org) => org._id);
    await WorkspaceModel.updateMany(
      { organizationId: { $in: ownedOrgIds } },
      { $set: { archivedAt: new Date() } },
    );
    await OrganizationModel.updateMany(
      { _id: { $in: ownedOrgIds } },
      { $set: { archivedAt: new Date() } },
    );
  }

  user.name = 'Deleted User';
  user.email = `deleted-${user._id.toString()}@deleted.local`;
  user.passwordHash = undefined;
  user.avatarUrl = undefined;
  user.jobTitle = undefined;
  user.availability = 'offline';
  user.availabilityMessage = undefined;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpiresAt = null;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.oauthAccounts = [];
  user.status = 'deleted';
  user.deletedAt = new Date();
  user.sessionVersion += 1;
  await user.save();

  return { deleted: true };
}
