import { Prisma, PrismaClient } from '@prisma/client';

type AuditClient = Prisma.TransactionClient | PrismaClient;

export interface AuditLogInput {
  action: string;
  actorUserId?: string | null;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

/**
 * Persists an immutable audit log entry inside the active transaction or Prisma client.
 */
export async function recordAuditLog(client: AuditClient, input: AuditLogInput): Promise<void> {
  await client.auditLog.create({
    data: {
      action: input.action,
      actorUserId: input.actorUserId ?? null,
      entityType: input.entityType,
      entityId: input.entityId,
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
    },
  });
}
