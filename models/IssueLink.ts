import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { ISSUE_LINK_TYPES, type IssueLinkType } from '@/lib/config/constants';

export interface IIssueLink extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  sourceIssueId: Types.ObjectId;
  targetIssueId: Types.ObjectId;
  linkType: IssueLinkType;
  createdById: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const issueLinkSchema = new Schema<IIssueLink>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    sourceIssueId: { type: Schema.Types.ObjectId, ref: 'Issue', required: true },
    targetIssueId: { type: Schema.Types.ObjectId, ref: 'Issue', required: true },
    linkType: { type: String, enum: ISSUE_LINK_TYPES, required: true },
    createdById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

issueLinkSchema.index({ sourceIssueId: 1, targetIssueId: 1, linkType: 1 }, { unique: true });
issueLinkSchema.index({ targetIssueId: 1 });

export const IssueLinkModel: Model<IIssueLink> =
  mongoose.models.IssueLink || mongoose.model<IIssueLink>('IssueLink', issueLinkSchema);
