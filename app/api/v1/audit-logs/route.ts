import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { emitEvent } from '@/lib/event-bus';
const prisma = new PrismaClient();

import { canAudit } from '@/utils/rbac';

export async function GET(req: NextRequest) {
  const role = req.headers.get('x-actor-role') as any;
  if (!role || !canAudit({ role })) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { searchParams } = new URL(req.url);
  const actorId = searchParams.get('actorId');
  const action = searchParams.get('action');
  const where: any = {};
  if (actorId) where.actorId = actorId;
  if (action) where.action = action;
  const logs = await prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200 });
  return NextResponse.json({ logs });
}

export async function POST(req: NextRequest) {
  const role = req.headers.get('x-actor-role') as any;
  if (!role || !canAudit({ role })) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const body = await req.json();
  const { actorId, action, resource, meta } = body;
  if (!actorId || !action) return NextResponse.json({ error: 'actorId & action required' }, { status: 400 });
  const log = await prisma.auditLog.create({ data: { actorId, action, resource, meta } });
  emitEvent('audit.logged', log);
  return NextResponse.json(log, { status: 201 });
}