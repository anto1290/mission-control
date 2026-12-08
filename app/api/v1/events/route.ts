import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getAuthUser } from '@/utils/auth';
import { rateLimit } from '@/utils/rate-limit';
import { createAuditLog } from '@/utils/audit';
import { emitEvent } from '@/lib/event-bus';

const prisma = new PrismaClient();

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type');
  const actorId = searchParams.get('actorId');
  const where: any = {};
  if (type) where.type = type;
  if (actorId) where.actorId = actorId;
  const events = await prisma.event.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
  return NextResponse.json({ events });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!rateLimit(`event-create:${user.id}`)) return NextResponse.json({ error: 'Rate limited' }, { status: 429 });
  const body = await req.json();
  const { type, actorId, resource, meta } = body;
  if (!type || !actorId) return NextResponse.json({ error: 'type & actorId required' }, { status: 400 });
  const event = await prisma.event.create({ data: { type, actorId, resource, meta } });
  emitEvent('event.created', event);
  await createAuditLog({ actorId: user.id, action: 'EVENT_CREATED', resource: event.id, meta: event });
  return NextResponse.json(event, { status: 201 });
}