import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface ILabel extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId?: Types.ObjectId | null;
  name: string;
  color: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const labelSchema = new Schema<ILabel>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 50 },
    color: { type: String, required: true, trim: true, default: '#4F46E5' },
    description: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true },
);

labelSchema.index({ workspaceId: 1, projectId: 1, name: 1 }, { unique: true });

export const LabelModel: Model<ILabel> =
  mongoose.models.Label || mongoose.model<ILabel>('Label', labelSchema);
