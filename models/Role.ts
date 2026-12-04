import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type { Permission } from '@/lib/config/permissions';

export interface IRole extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  key: string;
  name: string;
  description?: string;
  permissions: Permission[];
  rank: number;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    key: { type: String, required: true, lowercase: true, trim: true, maxlength: 64 },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 300 },
    permissions: { type: [String], default: [], required: true },
    rank: { type: Number, default: 20, required: true },
    isSystem: { type: Boolean, default: false, required: true },
  },
  { timestamps: true },
);

roleSchema.index({ workspaceId: 1, key: 1 }, { unique: true });
roleSchema.index({ organizationId: 1, workspaceId: 1 });

export const RoleModel: Model<IRole> =
  mongoose.models.Role || mongoose.model<IRole>('Role', roleSchema);
