import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface CommentReaction {
  emoji: string;
  userIds: Types.ObjectId[];
}

export interface IIssueComment extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  issueId: Types.ObjectId;
  authorId: Types.ObjectId;
  parentCommentId?: Types.ObjectId | null;
  body: string;
  mentions: Types.ObjectId[];
  reactions: CommentReaction[];
  editedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const commentReactionSchema = new Schema<CommentReaction>(
  {
    emoji: { type: String, required: true, trim: true, maxlength: 16 },
    userIds: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
  },
  { _id: false },
);

const issueCommentSchema = new Schema<IIssueComment>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    issueId: { type: Schema.Types.ObjectId, ref: 'Issue', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    parentCommentId: { type: Schema.Types.ObjectId, ref: 'IssueComment', default: null },
    body: { type: String, required: true, trim: true, maxlength: 20000 },
    mentions: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    reactions: { type: [commentReactionSchema], default: [] },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

issueCommentSchema.index({ issueId: 1, createdAt: 1 });
issueCommentSchema.index({ workspaceId: 1, issueId: 1 });

export const IssueCommentModel: Model<IIssueComment> =
  mongoose.models.IssueComment ||
  mongoose.model<IIssueComment>('IssueComment', issueCommentSchema);
