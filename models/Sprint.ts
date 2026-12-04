import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type SprintStatus = 'planned' | 'active' | 'completed';

export interface ISprint extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  name: string;
  goal?: string;
  status: SprintStatus;
  startDate?: Date | null;
  endDate?: Date | null;
  capacityPoints?: number | null;
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const sprintSchema = new Schema<ISprint>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    goal: { type: String, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['planned', 'active', 'completed'],
      default: 'planned',
      required: true,
    },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    capacityPoints: { type: Number, default: null, min: 0 },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

sprintSchema.index({ projectId: 1, status: 1, startDate: -1 });
sprintSchema.index({ workspaceId: 1, status: 1 });

export const SprintModel: Model<ISprint> =
  mongoose.models.Sprint || mongoose.model<ISprint>('Sprint', sprintSchema);
