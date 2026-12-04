import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { STATUS_CATEGORIES, type StatusCategory } from '@/lib/config/constants';

export interface WorkflowStatusDef {
  id: string;
  name: string;
  category: StatusCategory;
  color: string;
  order: number;
}

export interface IWorkflow extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId?: Types.ObjectId | null;
  name: string;
  isDefault: boolean;
  statuses: WorkflowStatusDef[];
  createdAt: Date;
  updatedAt: Date;
}

const workflowStatusSchema = new Schema<WorkflowStatusDef>(
  {
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 64 },
    category: { type: String, enum: STATUS_CATEGORIES, required: true },
    color: { type: String, required: true, trim: true, default: '#64748B' },
    order: { type: Number, required: true },
  },
  { _id: false },
);

const workflowSchema = new Schema<IWorkflow>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    isDefault: { type: Boolean, default: false, required: true },
    statuses: { type: [workflowStatusSchema], default: [], required: true },
  },
  { timestamps: true },
);

workflowSchema.index({ workspaceId: 1, projectId: 1 });
workflowSchema.index({ organizationId: 1, workspaceId: 1 });

export function createDefaultWorkflowStatuses(): WorkflowStatusDef[] {
  return [
    { id: 'todo', name: 'To Do', category: 'todo', color: '#64748B', order: 0 },
    { id: 'in_progress', name: 'In Progress', category: 'in_progress', color: '#2563EB', order: 1 },
    { id: 'in_review', name: 'In Review', category: 'in_progress', color: '#7C3AED', order: 2 },
    { id: 'done', name: 'Done', category: 'done', color: '#16A34A', order: 3 },
  ];
}

export const WorkflowModel: Model<IWorkflow> =
  mongoose.models.Workflow || mongoose.model<IWorkflow>('Workflow', workflowSchema);
