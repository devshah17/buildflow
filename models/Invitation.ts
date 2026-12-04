import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type InvitationStatus = 'pending' | 'accepted' | 'rejected' | 'revoked' | 'expired';

export interface IInvitation extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  email: string;
  roleKey: string;
  customRoleId?: Types.ObjectId | null;
  tokenHash: string;
  invitedById: Types.ObjectId;
  status: InvitationStatus;
  expiresAt: Date;
  respondedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    roleKey: { type: String, required: true, default: 'developer', trim: true },
    customRoleId: { type: Schema.Types.ObjectId, ref: 'Role', default: null },
    tokenHash: { type: String, required: true, unique: true, select: false },
    invitedById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'revoked', 'expired'],
      default: 'pending',
      required: true,
    },
    expiresAt: { type: Date, required: true },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

invitationSchema.index({ email: 1, status: 1 });
invitationSchema.index({ workspaceId: 1, status: 1 });
invitationSchema.index({ organizationId: 1, workspaceId: 1, email: 1 });

export const InvitationModel: Model<IInvitation> =
  mongoose.models.Invitation || mongoose.model<IInvitation>('Invitation', invitationSchema);
