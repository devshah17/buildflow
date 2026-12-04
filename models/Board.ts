import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type BoardType = 'kanban' | 'scrum';
export type BoardGroupBy = 'none' | 'assignee' | 'priority' | 'epic';

export interface BoardColumnDef {
  id: string;
  name: string;
  statusIds: string[];
  wipLimit?: number | null;
  order: number;
}

export interface BoardPreferences {
  groupBy: BoardGroupBy;
  showSubtasks: boolean;
  showStoryPoints: boolean;
}

export interface IBoard extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  name: string;
  type: BoardType;
  columns: BoardColumnDef[];
  preferences: BoardPreferences;
  createdAt: Date;
  updatedAt: Date;
}

const boardColumnSchema = new Schema<BoardColumnDef>(
  {
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 64 },
    statusIds: { type: [String], default: [] },
    wipLimit: { type: Number, default: null },
    order: { type: Number, required: true },
  },
  { _id: false },
);

const boardSchema = new Schema<IBoard>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, enum: ['kanban', 'scrum'], default: 'kanban', required: true },
    columns: { type: [boardColumnSchema], default: [], required: true },
    preferences: {
      groupBy: {
        type: String,
        enum: ['none', 'assignee', 'priority', 'epic'],
        default: 'none',
      },
      showSubtasks: { type: Boolean, default: true },
      showStoryPoints: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
);

boardSchema.index({ projectId: 1, type: 1 });
boardSchema.index({ organizationId: 1, workspaceId: 1 });

export const BoardModel: Model<IBoard> =
  mongoose.models.Board || mongoose.model<IBoard>('Board', boardSchema);
