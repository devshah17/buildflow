import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type { DefaultRoleKey } from '@/lib/config/constants';

export interface OrganizationSettings {
  allowGoogleAuth: boolean;
  requireEmailVerification: boolean;
  defaultWorkspaceRole: DefaultRoleKey;
}

export interface IOrganization extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  ownerId: Types.ObjectId;
  plan: 'free' | 'pro' | 'enterprise';
  settings: OrganizationSettings;
  archivedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const organizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 64 },
    description: { type: String, trim: true, maxlength: 500 },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, enum: ['free', 'pro', 'enterprise'], default: 'free', required: true },
    settings: {
      allowGoogleAuth: { type: Boolean, default: true },
      requireEmailVerification: { type: Boolean, default: false },
      defaultWorkspaceRole: { type: String, default: 'developer' },
    },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

organizationSchema.index({ ownerId: 1 });

export const OrganizationModel: Model<IOrganization> =
  mongoose.models.Organization || mongoose.model<IOrganization>('Organization', organizationSchema);
