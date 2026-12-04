import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface IIssueActivity extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  issueId: Types.ObjectId;
  actorId: Types.ObjectId;
  action: string;
  field?: string;
  fromValue?: unknown;
  toValue?: unknown;
  createdAt: Date;
}

const issueActivitySchema = new Schema<IIssueActivity>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    issueId: { type: Schema.Types.ObjectId, ref: 'Issue', required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, trim: true, maxlength: 100 },
    field: { type: String, trim: true, maxlength: 64 },
    fromValue: { type: Schema.Types.Mixed, default: undefined },
    toValue: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

issueActivitySchema.index({ issueId: 1, createdAt: -1 });
issueActivitySchema.index({ projectId: 1, createdAt: -1 });

export const IssueActivityModel: Model<IIssueActivity> =
  mongoose.models.IssueActivity ||
  mongoose.model<IIssueActivity>('IssueActivity', issueActivitySchema);
