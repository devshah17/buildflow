import type { ClientSession, Types } from 'mongoose';
import { AuditLogModel } from '@/models/AuditLog';

export interface RecordAuditLogInput {
  organizationId: Types.ObjectId;
  workspaceId?: Types.ObjectId | null;
  projectId?: Types.ObjectId | null;
  actorId: Types.ObjectId;
  action: string;
  entityType: string;
  entityId: string;
  previousValue?: unknown;
  newValue?: unknown;
  ipAddress?: string;
  userAgent?: string;
  session?: ClientSession;
}

/**
 * Appends an immutable audit trail entry for security, governance, and workspace activity feeds.
 */
export async function recordAuditLog(input: RecordAuditLogInput): Promise<void> {
  await AuditLogModel.create(
    [
      {
        organizationId: input.organizationId,
        workspaceId: input.workspaceId ?? null,
        projectId: input.projectId ?? null,
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        previousValue: input.previousValue,
        newValue: input.newValue,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
    ],
    input.session ? { session: input.session } : undefined,
  );
}
