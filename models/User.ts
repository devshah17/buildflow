import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type UserStatus = 'active' | 'deactivated' | 'deleted';
export type UserAvailability = 'online' | 'busy' | 'away' | 'offline';

export interface OAuthAccountLink {
  provider: 'google';
  providerAccountId: string;
}

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash?: string;
  avatarUrl?: string;
  jobTitle?: string;
  timezone: string;
  emailVerifiedAt?: Date | null;
  emailVerificationTokenHash?: string | null;
  emailVerificationExpiresAt?: Date | null;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: Date | null;
  status: UserStatus;
  availability: UserAvailability;
  availabilityMessage?: string;
  sessionVersion: number;
  lastActiveAt?: Date | null;
  lastWorkspaceId?: Types.ObjectId | null;
  oauthAccounts: OAuthAccountLink[];
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const oauthAccountSchema = new Schema<OAuthAccountLink>(
  {
    provider: { type: String, enum: ['google'], required: true },
    providerAccountId: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: { type: String, select: false },
    avatarUrl: { type: String, trim: true, maxlength: 500 },
    jobTitle: { type: String, trim: true, maxlength: 100 },
    timezone: { type: String, trim: true, default: 'UTC', maxlength: 64 },
    emailVerifiedAt: { type: Date, default: null },
    emailVerificationTokenHash: { type: String, select: false, default: null },
    emailVerificationExpiresAt: { type: Date, select: false, default: null },
    passwordResetTokenHash: { type: String, select: false, default: null },
    passwordResetExpiresAt: { type: Date, select: false, default: null },
    status: {
      type: String,
      enum: ['active', 'deactivated', 'deleted'],
      default: 'active',
      required: true,
    },
    availability: {
      type: String,
      enum: ['online', 'busy', 'away', 'offline'],
      default: 'online',
      required: true,
    },
    availabilityMessage: { type: String, trim: true, maxlength: 140 },
    sessionVersion: { type: Number, default: 1, required: true },
    lastActiveAt: { type: Date, default: null },
    lastWorkspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null },
    oauthAccounts: { type: [oauthAccountSchema], default: [] },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.index({ status: 1 });
userSchema.index({ emailVerificationTokenHash: 1 }, { sparse: true });
userSchema.index({ passwordResetTokenHash: 1 }, { sparse: true });
userSchema.index({ 'oauthAccounts.provider': 1, 'oauthAccounts.providerAccountId': 1 }, { sparse: true });

export const UserModel: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', userSchema);
