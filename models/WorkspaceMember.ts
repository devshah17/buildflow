import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  type DashboardDateRange,
  type DashboardPreferences,
  type DashboardWidgetId,
} from '@/lib/config/constants';
import type { Permission } from '@/lib/config/permissions';

export {
  DEFAULT_DASHBOARD_WIDGETS,
  type DashboardDateRange,
  type DashboardPreferences,
  type DashboardWidgetId,
};

export interface PermissionOverrides {
  allow: Permission[];
  deny: Permission[];
}

export interface IWorkspaceMember extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  userId: Types.ObjectId;
  roleKey: string;
  customRoleId?: Types.ObjectId | null;
  permissionOverrides: PermissionOverrides;
  dashboardPreferences: DashboardPreferences;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const workspaceMemberSchema = new Schema<IWorkspaceMember>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    roleKey: { type: String, required: true, default: 'developer', trim: true },
    customRoleId: { type: Schema.Types.ObjectId, ref: 'Role', default: null },
    permissionOverrides: {
      allow: { type: [String], default: [] },
      deny: { type: [String], default: [] },
    },
    dashboardPreferences: {
      widgets: { type: [String], default: [...DEFAULT_DASHBOARD_WIDGETS] },
      defaultDateRange: {
        type: String,
        enum: ['7d', '14d', '30d', '90d'],
        default: '30d',
      },
    },
    joinedAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: true },
);

workspaceMemberSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
workspaceMemberSchema.index({ userId: 1, organizationId: 1 });

export const WorkspaceMemberModel: Model<IWorkspaceMember> =
  mongoose.models.WorkspaceMember ||
  mongoose.model<IWorkspaceMember>('WorkspaceMember', workspaceMemberSchema);
