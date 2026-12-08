import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getAuthUser } from '@/utils/auth';
import { rateLimit } from '@/utils/rate-limit';
import { createAuditLog } from '@/utils/audit';
import { emitEvent } from '@/lib/event-bus';

const prisma = new PrismaClient();

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const where = status ? { status } : {};
  const approvals = await prisma.approvalRequest.findMany({ where, orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ approvals });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!rateLimit(`approval-create:${user.id}`)) return NextResponse.json({ error: 'Rate limited' }, { status: 429 });
  const body = await req.json();
  const { type, targetId, requestedBy } = body;
  if (!type || !targetId || !requestedBy) return NextResponse.json({ error: 'type, targetId, requestedBy required' }, { status: 400 });
  const approval = await prisma.approvalRequest.create({ data: { type, targetId, requestedBy, status: 'PENDING' } });
  emitEvent('approval.created', approval);
  await createAuditLog({ actorId: user.id, action: 'APPROVAL_CREATED', resource: approval.id, meta: approval });
  return NextResponse.json(approval, { status: 201 });
}