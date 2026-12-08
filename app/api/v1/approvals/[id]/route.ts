import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { emitEvent } from '@/lib/event-bus';
const prisma = new PrismaClient();

import { canApprove } from '@/utils/rbac';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const role = req.headers.get('x-actor-role') as any;
  if (!role || !canApprove({ role })) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;
  const body = await req.json();
  const { status, approvedBy } = body;
  if (!['APPROVED','REJECTED'].includes(status)) return NextResponse.json({ error: 'status must be APPROVED or REJECTED' }, { status: 400 });
  const approval = await prisma.approvalRequest.update({
    where: { id },
    data: { status, approvedBy, updatedAt: new Date() }
  });
  emitEvent('approval.updated', approval);
  await prisma.auditLog.create({
    data: {
      actorId: approvedBy || 'unknown',
      action: status === 'APPROVED' ? 'APPROVAL_APPROVED' : 'APPROVAL_REJECTED',
      resource: id,
      meta: JSON.stringify(approval)
    }
  });
  return NextResponse.json(approval);
}