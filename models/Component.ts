import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface IComponent extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  name: string;
  description?: string;
  leadId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const componentSchema = new Schema<IComponent>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 300 },
    leadId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

componentSchema.index({ projectId: 1, name: 1 }, { unique: true });

export const ComponentModel: Model<IComponent> =
  mongoose.models.Component || mongoose.model<IComponent>('Component', componentSchema);
