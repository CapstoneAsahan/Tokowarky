import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";

type PrismaClientOrTx = PrismaClient | Prisma.TransactionClient;

export interface AuditLogInput {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  metadata?: unknown;
}

export async function recordAuditLog(
  input: AuditLogInput,
  client: PrismaClientOrTx = prisma
) {
  try {
    await client.audit_logs.create({
      data: {
        user_id: input.userId ?? null,
        action: input.action,
        entity: input.entity,
        entity_id: input.entityId ?? null,
        before_json:
          input.beforeJson !== undefined
            ? (JSON.parse(JSON.stringify(input.beforeJson)) as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        after_json:
          input.afterJson !== undefined
            ? (JSON.parse(JSON.stringify(input.afterJson)) as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        metadata:
          input.metadata !== undefined
            ? (JSON.parse(JSON.stringify(input.metadata)) as Prisma.InputJsonValue)
            : Prisma.JsonNull,
      },
    });
  } catch (err) {
    console.error("[AuditLog] Failed to record audit log:", err);
  }
}
