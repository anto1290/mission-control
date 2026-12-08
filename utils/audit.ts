import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export async function createAuditLog(data: {
  actorId: string;
  action: string;
  resource: string;
  meta?: any;
}) {
  return prisma.auditLog.create({ data: { ...data, meta: data.meta ? JSON.stringify(data.meta) : undefined } });
}