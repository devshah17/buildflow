import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  STATUS_CATEGORIES,
  type IssuePriority,
  type IssueType,
  type StatusCategory,
} from '@/lib/config/constants';

export interface IIssue extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  issueNumber: number;
  key: string;
  type: IssueType;
  title: string;
  description?: string;
  acceptanceCriteria?: string;
  statusId: string;
  statusName: string;
  statusCategory: StatusCategory;
  priority: IssuePriority;
  assigneeId?: Types.ObjectId | null;
  reporterId: Types.ObjectId;
  sprintId?: Types.ObjectId | null;
  epicId?: Types.ObjectId | null;
  parentId?: Types.ObjectId | null;
  labelIds: Types.ObjectId[];
  componentIds: Types.ObjectId[];
  watcherIds: Types.ObjectId[];
  storyPoints?: number | null;
  startDate?: Date | null;
  dueDate?: Date | null;
  estimatedMinutes?: number | null;
  loggedMinutes: number;
  resolution?: string | null;
  resolvedAt?: Date | null;
  rank: number;
  epicColor?: string | null;
  customFieldValues: Map<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const issueSchema = new Schema<IIssue>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    issueNumber: { type: Number, required: true, min: 1 },
    key: { type: String, required: true, uppercase: true, trim: true, maxlength: 24 },
    type: { type: String, enum: ISSUE_TYPES, default: 'task', required: true },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 300 },
    description: { type: String, default: '' },
    acceptanceCriteria: { type: String, default: '' },
    statusId: { type: String, required: true, trim: true },
    statusName: { type: String, required: true, trim: true, maxlength: 64 },
    statusCategory: { type: String, enum: STATUS_CATEGORIES, required: true },
    priority: { type: String, enum: ISSUE_PRIORITIES, default: 'medium', required: true },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sprintId: { type: Schema.Types.ObjectId, ref: 'Sprint', default: null },
    epicId: { type: Schema.Types.ObjectId, ref: 'Issue', default: null },
    parentId: { type: Schema.Types.ObjectId, ref: 'Issue', default: null },
    labelIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Label' }], default: [] },
    componentIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Component' }], default: [] },
    watcherIds: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    storyPoints: { type: Number, default: null, min: 0 },
    startDate: { type: Date, default: null },
    dueDate: { type: Date, default: null },
    estimatedMinutes: { type: Number, default: null, min: 0 },
    loggedMinutes: { type: Number, default: 0, min: 0, required: true },
    resolution: { type: String, trim: true, default: null },
    resolvedAt: { type: Date, default: null },
    rank: { type: Number, default: 0, required: true },
    epicColor: { type: String, trim: true, default: null },
    customFieldValues: { type: Map, of: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

issueSchema.index({ projectId: 1, key: 1 }, { unique: true });
issueSchema.index({ projectId: 1, statusCategory: 1, rank: 1 });
issueSchema.index({ projectId: 1, sprintId: 1, rank: 1 });
issueSchema.index({ workspaceId: 1, assigneeId: 1, statusCategory: 1 });
issueSchema.index({ workspaceId: 1, dueDate: 1 });
issueSchema.index({ workspaceId: 1, updatedAt: -1 });
issueSchema.index({ workspaceId: 1, resolvedAt: -1 });

export const IssueModel: Model<IIssue> =
  mongoose.models.Issue || mongoose.model<IIssue>('Issue', issueSchema);
