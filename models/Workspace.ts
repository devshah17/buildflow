import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type { DefaultRoleKey } from '@/lib/config/constants';

export interface WorkspaceSettings {
  defaultRoleKey: DefaultRoleKey;
  timezone: string;
  visibility: 'private' | 'organization';
}

export interface IWorkspace extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  createdById: Types.ObjectId;
  settings: WorkspaceSettings;
  archivedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const workspaceSchema = new Schema<IWorkspace>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 64 },
    description: { type: String, trim: true, maxlength: 500 },
    createdById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    settings: {
      defaultRoleKey: { type: String, default: 'developer' },
      timezone: { type: String, default: 'UTC', trim: true, maxlength: 64 },
      visibility: { type: String, enum: ['private', 'organization'], default: 'organization' },
    },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

workspaceSchema.index({ slug: 1 }, { unique: true });
workspaceSchema.index({ organizationId: 1 });

export const WorkspaceModel: Model<IWorkspace> =
  mongoose.models.Workspace || mongoose.model<IWorkspace>('Workspace', workspaceSchema);
