import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type { DefaultRoleKey } from '@/lib/config/constants';

export interface IOrganizationMember extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  roleKey: DefaultRoleKey;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const organizationMemberSchema = new Schema<IOrganizationMember>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    roleKey: { type: String, required: true, default: 'developer' },
    joinedAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: true },
);

organizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
organizationMemberSchema.index({ userId: 1 });

export const OrganizationMemberModel: Model<IOrganizationMember> =
  mongoose.models.OrganizationMember ||
  mongoose.model<IOrganizationMember>('OrganizationMember', organizationMemberSchema);
