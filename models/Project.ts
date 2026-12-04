import mongoose, { Schema, type ClientSession, type Document, type Model, type Types } from 'mongoose';
import { ISSUE_TYPES, type IssueType } from '@/lib/config/constants';

export type ProjectStatus = 'planned' | 'active' | 'on_hold' | 'completed' | 'archived';
export type ProjectVisibility = 'private' | 'workspace';

export interface ProjectAvatar {
  color: string;
  icon?: string;
  url?: string;
}

export interface ProjectSettings {
  defaultIssueType: IssueType;
  defaultBoardType: 'kanban' | 'scrum';
  allowTimeTracking: boolean;
}

export interface IProject extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  name: string;
  key: string;
  description?: string;
  leadId: Types.ObjectId;
  startDate?: Date | null;
  endDate?: Date | null;
  status: ProjectStatus;
  category: string;
  avatar: ProjectAvatar;
  visibility: ProjectVisibility;
  issueCounter: number;
  defaultWorkflowId?: Types.ObjectId | null;
  settings: ProjectSettings;
  archivedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      minlength: 2,
      maxlength: 10,
    },
    description: { type: String, trim: true, maxlength: 2000 },
    leadId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['planned', 'active', 'on_hold', 'completed', 'archived'],
      default: 'active',
      required: true,
    },
    category: { type: String, trim: true, default: 'software', maxlength: 64 },
    avatar: {
      color: { type: String, default: '#4F46E5', trim: true },
      icon: { type: String, trim: true, maxlength: 40 },
      url: { type: String, trim: true, maxlength: 500 },
    },
    visibility: {
      type: String,
      enum: ['private', 'workspace'],
      default: 'workspace',
      required: true,
    },
    issueCounter: { type: Number, default: 0, required: true, min: 0 },
    defaultWorkflowId: { type: Schema.Types.ObjectId, ref: 'Workflow', default: null },
    settings: {
      defaultIssueType: { type: String, enum: ISSUE_TYPES, default: 'task' },
      defaultBoardType: { type: String, enum: ['kanban', 'scrum'], default: 'kanban' },
      allowTimeTracking: { type: Boolean, default: true },
    },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

projectSchema.index({ workspaceId: 1, key: 1 }, { unique: true });
projectSchema.index({ organizationId: 1, workspaceId: 1, status: 1 });
projectSchema.index({ workspaceId: 1, archivedAt: 1 });

export const ProjectModel: Model<IProject> =
  mongoose.models.Project || mongoose.model<IProject>('Project', projectSchema);

/**
 * Atomically increments a project's issueCounter and returns the next unique issue number and key (e.g. DEV-1).
 */
export async function allocateNextIssueKey(
  projectId: Types.ObjectId,
  session?: ClientSession,
): Promise<{ issueNumber: number; key: string }> {
  const updated = await ProjectModel.findOneAndUpdate(
    { _id: projectId },
    { $inc: { issueCounter: 1 } },
    { new: true, session, select: 'key issueCounter' },
  ).lean();

  if (!updated) {
    throw new Error('Project not found while allocating issue key');
  }

  return {
    issueNumber: updated.issueCounter,
    key: `${updated.key}-${updated.issueCounter}`,
  };
}
