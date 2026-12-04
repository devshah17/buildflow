import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface ITeam extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  leadId?: Types.ObjectId | null;
  memberIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const teamSchema = new Schema<ITeam>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 64 },
    description: { type: String, trim: true, maxlength: 400 },
    leadId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    memberIds: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
  },
  { timestamps: true },
);

teamSchema.index({ workspaceId: 1, slug: 1 }, { unique: true });
teamSchema.index({ organizationId: 1, workspaceId: 1 });

export const TeamModel: Model<ITeam> =
  mongoose.models.Team || mongoose.model<ITeam>('Team', teamSchema);
