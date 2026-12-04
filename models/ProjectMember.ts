import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type { PermissionOverrides } from '@/models/WorkspaceMember';

export interface IProjectMember extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  userId: Types.ObjectId;
  roleKey: string;
  customRoleId?: Types.ObjectId | null;
  permissionOverrides: PermissionOverrides;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const projectMemberSchema = new Schema<IProjectMember>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    roleKey: { type: String, required: true, default: 'developer', trim: true },
    customRoleId: { type: Schema.Types.ObjectId, ref: 'Role', default: null },
    permissionOverrides: {
      allow: { type: [String], default: [] },
      deny: { type: [String], default: [] },
    },
    joinedAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: true },
);

projectMemberSchema.index({ projectId: 1, userId: 1 }, { unique: true });
projectMemberSchema.index({ workspaceId: 1, userId: 1 });

export const ProjectMemberModel: Model<IProjectMember> =
  mongoose.models.ProjectMember ||
  mongoose.model<IProjectMember>('ProjectMember', projectMemberSchema);
